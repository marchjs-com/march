// OfflineManager: streamed download with progress, pause / resume by Range, restart without ranges, cancel, retry,
// quota guard, items / isSaved / remove / clear, objectUrl; the worker side answers Range requests with 206 slices.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../testing/dom.ts";

installDom({ url: "http://localhost/" });

// a Cache API in memory
const stores = new Map();
const key = (r) => (typeof r === "string" ? r : r.url);
globalThis.caches = {
  async open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      async put(r, res) { m.set(key(r), { body: await res.blob(), headers: [...res.headers], status: res.status }); },
      async match(r) { const e = m.get(key(r)); return e ? new Response(e.body, { status: e.status, headers: e.headers }) : undefined; },
      async delete(r) { return m.delete(key(r)); },
      async keys() { return [...m.keys()]; },
    };
  },
  async delete(name) { return stores.delete(name); },
  async has(name) { return stores.has(name); },
  async keys() { return [...stores.keys()]; },
};
let estimate = { usage: 0, quota: 10_000_000 };
Object.defineProperty(globalThis.navigator, "storage", { configurable: true, value: { estimate: async () => estimate, persisted: async () => false, persist: async () => true } });

const { offline, configureOffline, disposeOffline, simulatedFetcher, rangeResponse, offlineMediaHandler, OFFLINE_CACHE } = await import("./index.ts");
const { onManager } = await import("../manager.ts");
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error("timeout"); await tick(2); } };

const bytes = (n) => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = i % 251; return new Blob([a], { type: "video/webm" }); };
const files = new Map([["http://localhost/a.webm", bytes(4000)], ["http://localhost/b.webm", bytes(3000)], ["http://localhost/big.webm", bytes(9000)]]);
let requests = [];
const fake = (o = {}) => { const f = simulatedFetcher((u) => files.get(u), { bytesPerSecond: 400_000, chunk: 1000, latency: 1, ...o }); return (u, init) => { requests.push({ u, range: init.headers.Range ?? null }); return f(u, init); }; };
let n = 0;
const fresh = (o = {}) => { disposeOffline(); requests = []; configureOffline({ dbName: `t-${++n}`, fetcher: fake(o.net), maxBytes: 0, onQuota: null, concurrency: 2, ...o.cfg }); return offline(); };

test("save: streams with progress into the cache; items, isSaved, blob, events", async () => {
  const m = fresh();
  const seen = [];
  const off = onManager("offline:*", (e) => seen.push(e.type));
  const saved = m.isSaved("/a.webm");
  const t = m.save("/a.webm", { title: "Clip A", poster: "/a.jpg" });
  assert.equal(t.url, "http://localhost/a.webm");
  assert.equal(t.title, "Clip A");
  await until(() => t.state() === "downloading" && t.loaded() > 0);
  assert.equal(t.total(), 4000);
  assert.ok(t.progress() > 0 && t.progress() < 1);
  const item = await t.done;
  assert.equal(t.state(), "done");
  assert.equal(t.progress(), 1);
  assert.equal(item.size, 4000);
  assert.equal(item.type, "video/webm");
  await until(() => m.items().length === 1);
  assert.equal(m.items()[0].poster, "/a.jpg");
  assert.equal(saved(), true);
  const b = await m.blob("/a.webm");
  assert.equal(b.size, 4000);
  assert.equal(m.save("/a.webm"), t, "the same URL returns its task");
  assert.ok(seen.includes("start") && seen.includes("done"));
  off();
});

test("pause / resume continues with a Range request; without ranges it restarts", async () => {
  for (const ranges of [true, false]) {
    const m = fresh({ net: { ranges, bytesPerSecond: 50_000 } });
    const t = m.save("/big.webm");
    await until(() => t.loaded() >= 1000);
    t.pause();
    await until(() => t.state() === "paused");
    const at = t.loaded();
    assert.ok(at > 0 && at < 9000);
    t.resume();
    await t.done;
    assert.equal(t.state(), "done");
    assert.equal(requests.length, 2);
    assert.equal(requests[1].range, `bytes=${at}-`);
    const b = new Uint8Array(await (await m.blob("/big.webm")).arrayBuffer());
    assert.equal(b.length, 9000, ranges ? "continued" : "started again");
    assert.ok(b.every((x, i) => x === i % 251), "bytes in order");
  }
});

test("concurrency, cancel, error and retry", async () => {
  const m = fresh({ cfg: { concurrency: 1 }, net: { bytesPerSecond: 100_000 } });
  const a = m.save("/a.webm"), b = m.save("/b.webm");
  await until(() => a.state() === "downloading");
  assert.equal(b.state(), "queued");
  a.cancel();
  assert.equal(a.state(), "canceled");
  assert.equal(await a.done, null);
  assert.ok(!m.tasks().includes(a));
  await b.done;
  assert.equal(b.state(), "done");
  configureOffline({ fetcher: fake({ failAfter: 1000 }) });
  const m2 = offline();
  const c = m2.save("/big.webm");
  await until(() => c.state() === "error");
  assert.match(c.error(), /lost/);
  configureOffline({ fetcher: fake() });
  const m3 = offline();
  const d = m3.save("/big.webm");
  await until(() => d.state() !== "queued" && d.state() !== "downloading");
  assert.equal(d.state(), "done", String(d.error()));
  const e = m3.save("/missing.webm");
  await until(() => e.state() === "error");
  assert.match(e.error(), /404/);
});

test("quota guard: over maxBytes refuses (or asks onQuota) and emits offline:quota", async () => {
  const quotas = [];
  const off = onManager("offline:quota", (e) => quotas.push(e.detail));
  let m = fresh({ cfg: { maxBytes: 5000 } });
  await m.save("/a.webm").done;
  const t = m.save("/b.webm");
  await until(() => t.state() === "error");
  assert.equal(quotas.at(-1).reason, "max");
  assert.equal(quotas.at(-1).need, 3000);
  let asked = 0;
  m = fresh({ cfg: { maxBytes: 100, onQuota: () => { asked++; return true; } } });
  await m.save("/a.webm", { size: 4000 }).done;
  assert.equal(asked, 1, "asked once; saved anyway");
  estimate = { usage: 9_999_000, quota: 10_000_000 };
  m = fresh();
  const big = m.save("/big.webm");
  await until(() => big.state() === "error");
  assert.equal(quotas.at(-1).reason, "quota");
  estimate = { usage: 0, quota: 10_000_000 };
  const q = await m.quota();
  assert.deepEqual(Object.keys(q).sort(), ["mediaBytes", "persisted", "quota", "usage"]);
  assert.equal(await m.persist(), true);
  off();
});

test("remove, clear, objectUrl", async () => {
  const m = fresh();
  await m.save("/a.webm").done;
  await m.save("/b.webm").done;
  await until(() => m.items().length === 2);
  assert.equal((await m.quota()).mediaBytes, 7000);
  const u = await m.objectUrl("/a.webm");
  assert.ok(typeof u === "string" && u.length > 0);
  await m.remove("/a.webm");
  assert.equal(m.isSaved("/a.webm")(), false);
  assert.equal(await m.blob("/a.webm"), null);
  await m.clear();
  assert.equal(m.items().length, 0);
  assert.equal(await m.blob("/b.webm"), null);
});

test("worker side: Range requests get 206 slices from the cache; others go to the network", async () => {
  const full = new Response(bytes(1000), { headers: { "Content-Type": "video/webm" } });
  const r = await rangeResponse(full.clone(), "bytes=100-199");
  assert.equal(r.status, 206);
  assert.equal(r.headers.get("content-range"), "bytes 100-199/1000");
  const part = new Uint8Array(await r.arrayBuffer());
  assert.equal(part.length, 100);
  assert.equal(part[0], 100 % 251);
  assert.equal((await rangeResponse(full.clone(), "bytes=-10")).headers.get("content-range"), "bytes 990-999/1000");
  assert.equal((await rangeResponse(full.clone(), "bytes=5000-")).status, 416);
  assert.equal((await rangeResponse(full.clone(), null)).status, 200);
  const cache = await caches.open(OFFLINE_CACHE);
  await cache.put("http://localhost/v.webm", full.clone());
  let answer = null;
  const event = (url, headers) => ({ request: new Request(url, { headers }), respondWith: (p) => { answer = p; } });
  assert.equal(offlineMediaHandler(event("http://localhost/page.html", {})), false, "not media");
  assert.equal(offlineMediaHandler(event("http://localhost/v.webm", { Range: "bytes=0-9" })), true);
  const res = await answer;
  assert.equal(res.status, 206);
  assert.equal((await res.arrayBuffer()).byteLength, 10);
  disposeOffline();
});
