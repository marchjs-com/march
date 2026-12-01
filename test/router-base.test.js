// Router addresses under a base path: base "auto" (a <base>, the base march build wrote, the entry script's folder),
// relative link hrefs, the hash fallback where the address cannot change, old #/ links and the 404.html hand-over.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../src/testing/dom.ts";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const B = await import("../src/base/index.ts");
const page = (k) => async () => ({ default: () => k });
const ROUTES = { "/": page("home"), "/motion": page("motion"), "/motion/svg": page("svg"), "/users/:id": page("user") };

/** A fresh document at `url`, with an entry script or a march-base meta, and a router on it. */
async function boot(url, { script, meta, mode, base, lang } = {}) {
  const dom = installDom({ url });
  B._resetAppBase();
  if (meta) { const m = document.createElement("meta"); m.setAttribute("name", "march-base"); m.setAttribute("content", meta); document.head.appendChild(m); }
  if (script) { const s = document.createElement("script"); s.setAttribute("type", "module"); s.setAttribute("src", script); document.head.appendChild(s); }
  const R = await import("../src/router/index.ts");
  R._resetRouter();
  R.createRouter({ routes: ROUTES, ...(mode ? { mode } : {}), ...(base ? { base } : {}), ...(lang ? { base: (await import("../src/router/lang.ts")).langBase(lang) } : {}) });
  await tick();
  return { R, dom, done: () => { R._resetRouter(); dom.cleanup(); } };
}

test("base auto: from the entry script's folder, also on a prerendered sub-page", async () => {
  const a = await boot("http://h.test/march/motion/", { script: "../assets/main.js" });
  assert.equal(B.appBase(), "/march");
  assert.equal(a.R.path(), "/motion");
  assert.equal(B.appUrl("media/a.jpg"), "http://h.test/march/media/a.jpg", "public files resolve under the root, not the route");
  assert.equal(B.appUrl("/media/a.jpg"), "http://h.test/march/media/a.jpg", "a leading / means the app root");
  assert.equal(B.appUrl("https://x.test/a.jpg"), "https://x.test/a.jpg");
  await a.R.navigate("/motion/svg");
  assert.equal(location.pathname, "/march/motion/svg");
  assert.equal(a.R.path(), "/motion/svg");
  a.done();
});

test("base auto: the base march build wrote wins over the script; an explicit base wins over both", async () => {
  let a = await boot("http://h.test/app/users/7", { meta: "/app/", script: "/elsewhere/assets/main.js" });
  assert.equal(a.R.path(), "/users/7");
  assert.equal(a.R.params().id, "7");
  a.done();
  a = await boot("http://h.test/x/motion", { base: "/x/" });
  assert.equal(a.R.path(), "/motion");
  a.done();
});

test("hrefOf: links are relative to the current address (right under any base, also in a new tab)", async () => {
  const a = await boot("http://h.test/march/", { script: "./assets/main.js" });
  assert.equal(a.R.hrefOf("/motion"), "motion");
  assert.equal(a.R.hrefOf("/"), "./");
  await a.R.navigate("/motion/svg");
  assert.equal(a.R.hrefOf("/"), "../");
  assert.equal(a.R.hrefOf("/motion"), "../motion");
  assert.equal(a.R.hrefOf("/users/3?tab=a"), "../users/3?tab=a");
  for (const to of ["/", "/motion", "/users/3?tab=a", "/motion/svg"]) assert.equal(new URL(a.R.hrefOf(to), location.href).href, `http://h.test/march${to}`, to);
  a.done();
});

test("old hash links (#/motion) and the 404 hand-over (?m-path=) become the normal address, no extra history entry", async () => {
  let a = await boot("http://h.test/march/#/motion/svg", { script: "./assets/main.js" });
  assert.equal(location.pathname, "/march/motion/svg");
  assert.equal(location.hash, "");
  assert.equal(a.R.path(), "/motion/svg");
  assert.equal(history._stack.length, 1);
  a.done();
  a = await boot(`http://h.test/march/?m-path=${encodeURIComponent("/users/9?tab=b#top")}`, { script: "./assets/main.js" });
  assert.equal(`${location.pathname}${location.search}${location.hash}`, "/march/users/9?tab=b#top");
  assert.equal(a.R.params().id, "9");
  a.done();
  // an in-page anchor is not a route
  a = await boot("http://h.test/march/motion#section", { script: "./assets/main.js" });
  assert.equal(a.R.path(), "/motion");
  assert.equal(location.hash, "#section");
  a.done();
});

test("file:// : hash fallback with the same routes; a prerendered sub-page file opens as its route", async () => {
  const a = await boot("file:///D:/dist/motion/index.html", { script: "../assets/main.js" });
  assert.equal(a.R.path(), "/motion", "the route comes from the file's place under the root");
  assert.equal(a.R.hrefOf("/motion/svg"), "#/motion/svg");
  await a.R.navigate("/motion/svg");
  assert.equal(location.hash, "#/motion/svg");
  assert.equal(location.pathname, "/D:/dist/motion/index.html", "the file stays");
  assert.equal(a.R.path(), "/motion/svg");
  history.back(); await tick();
  assert.equal(a.R.path(), "/motion", "back returns to the file's own route");
  a.done();
});

test("a sandbox that refuses pushState: the first navigation falls back to hash, nothing breaks", async () => {
  const dom = installDom({ url: "https://sandbox.test/" });
  B._resetAppBase();
  const R = await import("../src/router/index.ts");
  R._resetRouter();
  const real = history.pushState.bind(history);
  history.pushState = (s, t, u) => { if (!String(u).startsWith("#")) throw new Error("SecurityError"); real(s, t, u); };
  R.createRouter({ routes: ROUTES });
  await tick();
  await R.navigate("/motion");
  assert.equal(location.hash, "#/motion");
  assert.equal(R.path(), "/motion");
  assert.equal(R.hrefOf("/motion/svg"), "#/motion/svg");
  history.back(); await tick();
  R._resetRouter(); dom.cleanup();
});

test("Link: a plain getter href (Button href=…) is called, not turned into text", async () => {
  const a = await boot("http://h.test/");
  const { h } = await import("../src/dom/h.ts");
  const el = h(a.R.Link, { href: () => "/motion", children: "go" });
  document.body.appendChild(el);
  await tick();
  assert.equal(el.getAttribute("href"), "motion", "the getter's value, relative to the current folder");
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
  await tick();
  assert.equal(a.R.path(), "/motion");
  a.done();
});

test("Link: the caller's onClick / onFocus run; its preventDefault() keeps the router out", async () => {
  const a = await boot("http://h.test/");
  const { h } = await import("../src/dom/h.ts");
  const seen = [];
  let stop = false;
  const el = h(a.R.Link, { href: "/motion", onClick: (e) => { seen.push("click"); if (stop) e.preventDefault(); }, onFocus: () => seen.push("focus"), children: "go" });
  document.body.appendChild(el);
  el.dispatchEvent(new FocusEvent("focus"));
  stop = true;
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
  await tick();
  assert.equal(a.R.path(), "/", "the caller prevented it");
  stop = false;
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
  await tick();
  assert.equal(a.R.path(), "/motion");
  assert.deepEqual(seen, ["focus", "click", "click"]);
  a.done();
});

test("route keep: the page stays while only its params change (pageKey without params)", async () => {
  const R = await import("../src/router/index.ts");
  const { _router } = await import("../src/router/router.ts");
  const kept = { pattern: "/api/*", keep: true }, fresh = { pattern: "/users/:id" };
  assert.equal(_router.pageKey(kept, { rest: "core/batch" }), _router.pageKey(kept, { rest: "core/computed" }));
  assert.notEqual(_router.pageKey(fresh, { id: "1" }), _router.pageKey(fresh, { id: "2" }));
  assert.ok(R);
});

test("route keep: moving between params of a kept page skips the page transition", async () => {
  const dom = installDom({ url: "http://h.test/" });
  B._resetAppBase();
  const R = await import("../src/router/index.ts");
  R._resetRouter();
  let wraps = 0;
  R.createRouter({ routes: [{ path: "/", load: page("home") }, { path: "/api/*", load: page("api"), keep: true }, { path: "/other", load: page("o") }] });
  await tick();
  R.setNavigationWrapper((apply) => { wraps++; apply(); });
  await R.navigate("/api/core/batch"); await tick();
  const first = wraps;
  await R.navigate("/api/core/computed"); await tick();
  assert.equal(wraps, first, "same kept page: no transition");
  await R.navigate("/other"); await tick();
  assert.equal(wraps, first + 1, "another page: transition");
  R._resetRouter(); dom.cleanup();
});

test("memoryHistory: the router keeps its own address; the page's address, history and title never change", async () => {
  const dom = installDom({ url: "http://h.test/showcase/navigation/routing" });
  B._resetAppBase();
  const R = await import("../src/router/index.ts");
  R._resetRouter();
  const title = document.title, before = history.length;
  R.createRouter({ routes: ROUTES, history: R.memoryHistory(), title: (to) => `T ${to.path}` });
  await tick();
  assert.equal(R.path(), "/", "it starts at / (or at its start), not at the page's address");
  await R.navigate("/motion");
  await R.navigate("/users/7?tab=posts");
  assert.equal(R.path(), "/users/7");
  assert.equal(R.query().tab, "posts");
  assert.equal(location.pathname, "/showcase/navigation/routing", "the page's address stays");
  assert.equal(history.length, before, "no entry in the page's history");
  assert.equal(document.title, title, "nor its title");
  R.back();
  await tick(30);
  assert.equal(R.path(), "/motion", "back walks the router's own list");
  await R.navigate("/motion/svg", { replace: true });
  R.back();
  await tick(30);
  assert.equal(R.path(), "/", "a replaced entry is not a new one");
  assert.equal(R.hrefOf("/motion"), "#/motion", "links point at the route, not at a page address");
  R._resetRouter();
  R.createRouter({ routes: ROUTES, history: R.memoryHistory("/users/3") });
  await tick();
  assert.equal(R.path(), "/users/3", "memoryHistory(start): the first address");
  R._resetRouter();
  dom.cleanup();
});

test("_resetRouter clears the router's whole URL state (hash, modal path, named outlets)", async () => {
  const a = await boot("http://h.test/motion#part");
  assert.equal(a.R.hash(), "#part");
  a.R._router.S.modalTo.set("/users/1");
  a.R._router.slot("aside").set({ to: { path: "/users/2" } });
  a.R._resetRouter();
  assert.equal(a.R.hash(), "");
  assert.equal(a.R._router.S.modalTo(), null);
  assert.equal(a.R.outletRoute("aside"), null);
  a.done();
});

test("langBase: the address starts with the language; routes and path() do not see it; a switch rewrites the address in place", async () => {
  const { signal } = await import("../src/core/reactive.ts");
  const cur = signal("tr"), set = [];
  const lang = { codes: ["tr", "en", "ar"], get: cur, set: (c) => { set.push(c); cur.set(c); } };
  // an address without a code gets the active one, in place
  let a = await boot("http://h.test/march/motion/svg?x=1#top", { meta: "/march/", lang });
  assert.equal(`${location.pathname}${location.search}${location.hash}`, "/march/tr/motion/svg?x=1#top");
  assert.equal(a.R.path(), "/motion/svg");
  assert.equal(history._stack.length, 1, "no history entry");
  // links and navigation carry the code
  assert.equal(a.R.hrefOf("/users/7"), "../users/7");
  await a.R.navigate("/users/7");
  assert.equal(location.pathname, "/march/tr/users/7");
  assert.equal(a.R.params().id, "7");
  // a switch elsewhere (a language picker): the same page in the new language, in place
  const before = history._stack.length;
  cur.set("ar"); await tick();
  assert.equal(location.pathname, "/march/ar/users/7");
  assert.equal(history._stack.length, before, "in place");
  assert.equal(a.R.path(), "/users/7");
  a.done();
  // an address with another code switches the language; the home page is /<code>
  cur.set("tr"); set.length = 0;
  a = await boot("http://h.test/march/en", { meta: "/march/", lang });
  assert.deepEqual(set, ["en"]);
  assert.equal(a.R.path(), "/");
  assert.equal(location.pathname, "/march/en");
  a.done();
});
