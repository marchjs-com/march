import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { TransferRow } = await import("./index.ts");

const mount = (view) => { const el = document.createElement("div"); document.body.appendChild(el); return [el, render(view, el)]; };
const visible = (el) => [...el.querySelectorAll(".m-transfer-actions button")].filter((b) => !b.hidden).map((b) => b.getAttribute("aria-label"));

test("TransferRow: reads accessors, names the bar, writes bytes · speed · time left", () => {
  const state = signal("uploading"), loaded = signal(1024 * 1024);
  const task = { name: "beach.png", kind: "image", state, loaded, total: 4 * 1024 * 1024, speed: () => 1024 * 1024, eta: () => 3, pause() {}, cancel() {} };
  const [el, dispose] = mount(() => h(TransferRow, { task }));
  const row = el.querySelector(".m-transfer");
  assert.equal(row.getAttribute("role"), "group");
  assert.equal(row.getAttribute("aria-label"), "beach.png");
  const bar = row.querySelector("[role=progressbar]");
  assert.equal(bar.getAttribute("aria-label"), "Uploading beach.png");
  assert.equal(bar.getAttribute("aria-valuenow"), "25");
  assert.equal(row.querySelector(".m-transfer-nums").textContent, "1 MB of 4 MB · 1 MB/s · 0:03 left");
  assert.equal(row.querySelector(".m-transfer-badge").textContent, "Uploading");
  assert.ok(row.querySelector(".m-transfer-kind.is-image svg"), "kind icon without a thumbnail");
  assert.deepEqual(visible(row), ["Pause beach.png", "Cancel beach.png"]);
  loaded.set(2 * 1024 * 1024);
  assert.equal(bar.getAttribute("aria-valuenow"), "50");
  dispose();
});

test("TransferRow: buttons follow the state, pause ⇄ resume is one button; done shows the check", () => {
  const state = signal("uploading");
  const calls = [];
  const task = { name: "a.mp4", kind: "video", state, progress: 0.4, pause: () => { calls.push("pause"); state.set("paused"); }, resume: () => { calls.push("resume"); state.set("uploading"); }, cancel() {}, retry: () => calls.push("retry") };
  const [el, dispose] = mount(() => h(TransferRow, { task, onRemove: () => calls.push("remove"), doneMotion: false }));
  const toggle = el.querySelector(".m-transfer-toggle");
  toggle.click();
  assert.equal(toggle.getAttribute("aria-label"), "Resume a.mp4");
  assert.equal(el.querySelector(".m-transfer").classList.contains("is-paused"), true);
  toggle.click();
  assert.deepEqual(calls, ["pause", "resume"]);
  state.set("error");
  assert.deepEqual(visible(el), ["Retry a.mp4", "Remove a.mp4"]);
  assert.ok(el.querySelector(".m-transfer-error[role=alert]"));
  assert.ok(el.querySelector(".m-transfer-mark .m-checkmark.is-no"));
  state.set("done");
  assert.deepEqual(visible(el), ["Remove a.mp4"]);
  assert.ok(el.querySelector(".m-transfer-mark .m-checkmark.is-yes"));
  el.querySelector(".m-transfer-remove").click();
  assert.equal(calls.at(-1), "remove");
  dispose();
});

test("TransferRow: every part and text is yours", () => {
  const task = { name: "talk.mp3", kind: "audio", state: "downloading", loaded: 10, total: 100, speed: 5, eta: 18, cancel() {} };
  const [el, dispose] = mount(() => h(TransferRow, {
    task, direction: "down", variant: "compact", badge: (s) => h("b", { class: "own-badge" }, s), thumb: () => h("i", { class: "own-thumb" }),
    actions: ["cancel"], icons: { cancel: "×" }, directionIcon: false,
    labels: { cancel: (n) => `Stop ${n}`, progress: (n) => `Getting ${n}`, of: (a, b) => `${a}/${b}`, speed: (s) => `${s} per second`, left: (x) => `${x} to go` },
  }));
  const row = el.querySelector(".m-transfer");
  assert.ok(row.classList.contains("m-transfer-compact") && row.classList.contains("is-down"));
  assert.equal(row.querySelector(".own-badge").textContent, "downloading");
  assert.ok(row.querySelector(".own-thumb"));
  assert.equal(row.querySelector(".m-transfer-dir"), null);
  assert.equal(row.querySelector("[role=progressbar]").getAttribute("aria-label"), "Getting talk.mp3");
  assert.equal(row.querySelector(".m-transfer-nums").textContent, "10 B/100 B · 5 B per second · 0:18 to go");
  assert.deepEqual(visible(row), ["Stop talk.mp3"]);
  assert.equal(row.querySelector(".m-transfer-cancel").textContent, "×");
  dispose();
  const [el2, d2] = mount(() => h(TransferRow, { task: { name: "x", state: "queued" }, thumb: false, meta: false, actions: false }));
  assert.equal(el2.querySelector(".m-transfer-thumb"), null);
  assert.equal(el2.querySelector(".m-transfer-meta"), null);
  assert.equal(el2.querySelector(".m-transfer-actions"), null);
  d2();
});
