import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
const { UpNext } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const item = { title: "The Lighthouse", subtitle: "S1 · E4", image: "/next.jpg", description: "The keeper finds a letter.", duration: 2580 };
manualClock(true);
const run = (ms) => { for (let i = 0; i < ms / 100; i++) step(100); };

test("UpNext: shows when open, counts down on the motion clock and plays at 0", () => {
  const open = signal(false), played = [];
  const m = mount(() => h(UpNext, { item, open, seconds: 6, motion: false, onPlay: (it) => played.push(it.title) }));
  assert.equal(m.el.querySelector(".m-upnext-card"), null);
  open.set(true);
  assert.equal(m.el.querySelector(".m-upnext-title").textContent, "The Lighthouse");
  assert.equal(m.el.querySelector(".m-upnext-sub").textContent, "S1 · E4 · 43:00");
  assert.equal(m.el.querySelector(".m-upnext-count").textContent, "in 6");
  assert.equal(m.el.querySelector(".m-live-status").textContent, "Next episode in 6 seconds");
  assert.ok(m.el.querySelector(".m-upnext-img") && m.el.querySelector(".m-upnext-bar"));
  run(1100);
  assert.equal(m.el.querySelector(".m-upnext-count").textContent, "in 5");
  assert.equal(m.el.querySelector(".m-live-status").textContent, "Next episode in 5 seconds");
  run(3000);
  assert.equal(m.el.querySelector(".m-live-status").textContent, "Next episode in 5 seconds", "not every second");
  assert.deepEqual(played, []);
  run(2000);
  assert.deepEqual(played, ["The Lighthouse"]);
  run(2000);
  assert.equal(played.length, 1, "once");
  m.dispose();
});

test("UpNext: hover and the paused prop hold the countdown; Esc and Cancel cancel; Play now plays", () => {
  const paused = signal(false), played = [], canceled = [];
  const m = mount(() => h(UpNext, { item, open: true, seconds: 3, paused, motion: false, onPlay: () => played.push(1), onCancel: () => canceled.push(1) }));
  const root = m.el.querySelector(".m-upnext");
  root.dispatchEvent(new Event("pointerenter"));
  run(5000);
  assert.equal(m.el.querySelector(".m-upnext-count").textContent, "in 3", "held while hovered");
  root.dispatchEvent(new Event("pointerleave"));
  paused.set(true);
  run(5000);
  assert.deepEqual(played, [], "held while paused");
  root.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.deepEqual(canceled, [1]);
  m.el.querySelector(".m-upnext-cancel").click();
  assert.deepEqual(canceled, [1, 1]);
  m.el.querySelector(".m-upnext-play").click();
  assert.deepEqual(played, [1]);
  m.dispose();
});

test("UpNext: every part off, own labels, autoplay off stops at 0", () => {
  const played = [];
  const m = mount(() => h(UpNext, { item, open: true, seconds: 2, autoplay: false, image: false, description: false, ring: false, cancelButton: false, class: "mine", motion: false,
    labels: { playNow: "Watch", upNext: "Coming up", countdown: (s) => `${s}s`, announce: (s) => `Starts in ${s}` }, onPlay: () => played.push(1) }));
  const root = m.el.querySelector(".m-upnext");
  assert.ok(root.classList.contains("mine"));
  assert.equal(root.getAttribute("aria-label"), "Coming up");
  assert.equal(m.el.querySelector(".m-upnext-heading").textContent, "Coming up");
  assert.equal(m.el.querySelector(".m-upnext-count").textContent, "2s");
  assert.equal(m.el.querySelector(".m-live-status").textContent, "Starts in 2");
  for (const c of [".m-upnext-media", ".m-upnext-desc", ".m-upnext-bar", ".m-upnext-cancel"]) assert.equal(m.el.querySelector(c), null, c);
  assert.equal(m.el.querySelector(".m-upnext-play").textContent.trim(), "Watch");
  run(4000);
  assert.equal(m.el.querySelector(".m-upnext-count").textContent, "0s");
  assert.deepEqual(played, []);
  m.dispose();
});
