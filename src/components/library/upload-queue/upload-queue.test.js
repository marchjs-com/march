import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { UploadQueue, queueTotals } = await import("./index.ts");
const { uploads, configureUploads, disposeUploads } = await import("../../../managers/upload/index.ts");
const { memoryAdapter } = await import("../../../media-lib/storage.ts");

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 5000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error("timed out"); await tick(5); } };
const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const shown = (el) => [...el.querySelectorAll(".m-uq-actions button")].filter((b) => !b.hidden).map((b) => b.getAttribute("aria-label"));

test("queueTotals: counts, bytes, speed, eta; canceled ones left out", () => {
  const s = queueTotals([
    { name: "a", state: "done", total: 100 },
    { name: "b", state: "uploading", loaded: 50, total: 100, speed: 10 },
    { name: "c", state: () => "canceled", total: 1000 },
  ]);
  assert.deepEqual({ ...s }, { count: 2, done: 1, active: 1, failed: 0, loaded: 150, size: 200, speed: 10, eta: 5, progress: 0.75 });
});

test("UploadQueue: follows the upload manager; summary, rows, pause all, clear finished, live status", async () => {
  configureUploads({ adapter: memoryAdapter({ speed: 400_000, latency: 1 }), concurrency: 1 });
  const [el, dispose] = mount(() => h(UploadQueue, { motion: false }));
  const root = el.querySelector("section.m-uq");
  assert.equal(root.getAttribute("aria-label"), "Uploads");
  assert.equal(el.querySelector(".m-uq-empty").textContent, "Nothing to upload");
  const a = uploads().upload(new File([new Uint8Array(40_000)], "a.png", { type: "image/png" }));
  const b = uploads().upload(new File([new Uint8Array(40_000)], "b.wav", { type: "audio/wav" }));
  await tick(1);
  assert.equal(el.querySelectorAll(".m-uq-item").length, 2);
  assert.equal(el.querySelector(".m-uq-empty"), null);
  assert.match(el.querySelector(".m-uq-summary").textContent, /^0 of 2/);
  assert.deepEqual(shown(el), ["Pause all", "Cancel all"]);
  el.querySelector(".m-uq-pauseAll").click();
  assert.equal(b.state(), "paused");
  assert.deepEqual(shown(el), ["Resume all", "Cancel all"]);
  el.querySelector(".m-uq-resumeAll").click();
  await Promise.all([a.done, b.done]);
  await tick(1);
  assert.equal(el.querySelector(".m-uq-summary").textContent, "2 of 2");
  assert.equal(el.querySelector("[aria-live=polite]").textContent, "2 of 2 uploaded");
  assert.equal(el.querySelectorAll(".m-transfer.is-done").length, 2);
  assert.deepEqual(shown(el), ["Clear finished"]);
  el.querySelector(".m-uq-clearDone").click();
  await until(() => el.querySelectorAll(".m-uq-item").length === 0);
  dispose();
  disposeUploads();
});

test("UploadQueue: own tasks, floating tray folds into a ring and opens again", async () => {
  const state = signal("downloading");
  const tasks = [{ id: 1, name: "song.mp3", kind: "audio", state, loaded: 30, total: 100, speed: 10, cancel: () => state.set("canceled") }];
  const folded = signal(false);
  const cleared = [];
  const [el, dispose] = mount(() => h(UploadQueue, { tasks, variant: "floating", placement: "top-start", direction: "down", "bind:collapsed": folded, onClear: (x) => cleared.push(...x), motion: false,
    title: "Downloads", labels: { expand: "Open downloads", collapse: "Fold" } }));
  const root = el.querySelector(".m-uq");
  assert.ok(root.classList.contains("m-uq-floating") && root.classList.contains("m-uq-top-start"));
  assert.equal(el.querySelector(".m-uq-title").textContent, "Downloads");
  assert.ok(el.querySelector(".m-transfer.is-down"));
  assert.match(el.querySelector(".m-uq-summary").textContent, /^0 of 1 · 10 B\/s · 0:07 left$/);
  el.querySelector(".m-uq-collapse").click();
  assert.equal(folded(), true);
  const ring = el.querySelector(".m-uq-ring");
  assert.ok(ring);
  assert.match(ring.getAttribute("aria-label"), /^Open downloads: 0 of 1/);
  assert.equal(ring.querySelector(".m-ring-text").textContent, "1");
  ring.click();
  assert.equal(folded(), false);
  assert.ok(el.querySelector(".m-uq-panel"));
  el.querySelector(".m-uq-cancelAll").click();
  assert.equal(state(), "canceled");
  el.querySelector(".m-uq-clearDone").click();
  assert.equal(cleared[0].name, "song.mp3");
  dispose();
});

test("UploadQueue: pause all leaves finished tasks finished, so clear finished still finds them", () => {
  const mk = (name, st) => { const state = signal(st); return { id: name, name, kind: "image", state, loaded: 1, total: 2, pause: () => state.set("paused"), resume: () => state.set("uploading") }; };
  const tasks = [mk("a.png", "uploading"), mk("b.png", "done")];
  const cleared = [];
  const [el, dispose] = mount(() => h(UploadQueue, { tasks, onClear: (x) => cleared.push(...x), motion: false }));
  el.querySelector(".m-uq-pauseAll").click();
  assert.deepEqual(tasks.map((t) => t.state()), ["paused", "done"]);
  el.querySelector(".m-uq-resumeAll").click();
  assert.deepEqual(tasks.map((t) => t.state()), ["uploading", "done"]);
  el.querySelector(".m-uq-clearDone").click();
  assert.deepEqual(cleared.map((t) => t.name), ["b.png"]);
  dispose();
});

test("UploadQueue: parts off, own row, compact", () => {
  const tasks = signal([{ id: "x", name: "x.png", state: "queued" }]);
  const [el, dispose] = mount(() => h(UploadQueue, { tasks, variant: "compact", summary: false, actions: false, title: false, row: (t) => h("b", { class: "own-row" }, t.name), empty: "—" }));
  assert.ok(el.querySelector(".m-uq-compact"));
  assert.equal(el.querySelector(".m-uq-summary"), null);
  assert.equal(el.querySelector(".m-uq-actions"), null);
  assert.equal(el.querySelector(".m-uq-title"), null);
  assert.equal(el.querySelector(".own-row").textContent, "x.png");
  tasks.set([]);
  assert.equal(el.querySelector(".m-uq-empty").textContent, "—");
  dispose();
});
