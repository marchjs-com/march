// DownloadQueue: empty state, running rows with pause / cancel, saved rows sorted, open / remove, quota bar with
// persist, group filter, header and quota off.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";

const { document } = installDom({ url: "http://localhost/" });
let persisted = false;
Object.defineProperty(globalThis.navigator, "storage", { configurable: true, value: { estimate: async () => ({ usage: 2_000_000, quota: 10_000_000 }), persisted: async () => persisted, persist: async () => (persisted = true) } });
const { h, render } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { configureOffline, offline, disposeOffline, simulatedFetcher } = await import("../../../managers/offline/index.ts");
const { DownloadQueue } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error("timeout"); await tick(3); } };

const files = { "/a.webm": 3000, "/b.wav": 1000, "/c.webm": 2000, "/slow.webm": 40000 };
let n = 0;
const fresh = () => { disposeOffline(); configureOffline({ dbName: `dq-${++n}`, fetcher: simulatedFetcher((u) => { const s = files[new URL(u).pathname]; return s ? new Blob([new Uint8Array(s)], { type: u.endsWith(".wav") ? "audio/wav" : "video/webm" }) : null; }, { bytesPerSecond: 40_000, chunk: 1000, latency: 1 }) }); return offline(); };

test("empty state, then a running row with pause and cancel", async () => {
  const m = fresh();
  const { el, dispose } = mount(() => h(DownloadQueue, { motion: false }));
  assert.equal(el.querySelector(".m-dlq").getAttribute("aria-label"), "Downloads");
  assert.match(el.querySelector(".m-empty-title").textContent, /Nothing saved/);
  const t = m.save("/slow.webm", { title: "Slow clip" });
  await until(() => el.querySelector(".m-transfer.is-downloading"));
  assert.equal(el.querySelector(".m-empty"), null);
  assert.equal(el.querySelector(".m-transfer").getAttribute("aria-label"), "Slow clip");
  assert.match(el.querySelector(".m-dlq-count").textContent, /0 saved · 1 downloading/);
  el.querySelector(".m-transfer-toggle").click();
  await until(() => t.state() === "paused");
  await until(() => el.querySelector(".m-transfer.is-paused"));
  el.querySelector(".m-transfer-cancel").click();
  await until(() => el.querySelector(".m-empty"));
  dispose();
});

test("saved rows: sorted, open, remove; quota bar with persist", async () => {
  const m = fresh();
  await m.save("/a.webm", { title: "Beta", poster: "/a.jpg" }).done;
  await m.save("/b.wav", { title: "Alpha" }).done;
  await m.save("/c.webm", { title: "Gamma" }).done;
  const opened = [], removed = [];
  const { el, dispose } = mount(() => h(DownloadQueue, { motion: false, sort: "name", onOpen: (it) => opened.push(it.title), onRemove: (u) => removed.push(u) }));
  await until(() => el.querySelectorAll(".m-transfer").length === 3);
  const names = () => [...el.querySelectorAll(".m-transfer")].map((x) => x.getAttribute("aria-label"));
  assert.deepEqual(names(), ["Alpha", "Beta", "Gamma"]);
  assert.ok(el.querySelector(".m-dlq-sort"), "sort control from two items on");
  [...el.querySelectorAll(".m-dlq-sort button, .m-dlq-sort [role=radio]")].find((b) => /Size/.test(b.textContent))?.click();
  await until(() => names()[0] === "Beta");
  assert.deepEqual(names(), ["Beta", "Gamma", "Alpha"]);
  el.querySelector(".m-dlq-open").click();
  assert.deepEqual(opened, ["Beta"]);
  assert.equal(el.querySelector(".m-dlq-open img").getAttribute("src"), "/a.jpg");
  await until(() => el.querySelector(".m-dlq-quota"));
  assert.match(el.querySelector(".m-dlq-quota-text").textContent, /free/);
  el.querySelector(".m-dlq-persist").click();
  await until(() => el.querySelector(".m-dlq-persisted"));
  el.querySelector(".m-transfer-remove").click();
  await until(() => el.querySelectorAll(".m-transfer").length === 2);
  assert.deepEqual(removed, ["http://localhost/a.webm"]);
  dispose();
});

test("group filter, header / quota off, own empty state, labels", async () => {
  const m = fresh();
  await m.save("/a.webm", { title: "One", group: "S1" }).done;
  await m.save("/c.webm", { title: "Two", group: "S2" }).done;
  const { el, dispose } = mount(() => [
    h(DownloadQueue, { group: "S1", header: false, quota: false, class: "one" }),
    h(DownloadQueue, { group: "none", empty: h("p", { class: "own-empty" }, "Nada"), labels: { title: "Library" }, quota: false }),
  ]);
  await until(() => el.querySelectorAll(".one .m-transfer").length === 1);
  assert.equal(el.querySelector(".one .m-dlq-head"), null);
  assert.equal(el.querySelector(".one .m-dlq-quota"), null);
  assert.ok(el.querySelector(".own-empty"));
  assert.equal(el.querySelectorAll(".m-dlq")[1].getAttribute("aria-label"), "Library");
  dispose();
  disposeOffline();
});
