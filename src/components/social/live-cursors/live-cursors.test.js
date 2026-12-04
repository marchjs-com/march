import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { LiveCursors, trackCursor } = await import("./index.ts");
const { peerColor } = await import("../../../ui/format.ts");
locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

test("LiveCursors: a decorative layer, one cursor per id in its peer colour with a name tag", () => {
  const cursors = signal([{ id: "u1", name: "Ayşe", x: 10, y: 20 }, { id: "u2", name: "Mert", x: 50, y: 60, shape: "caret" }]);
  const m = mount(() => h(LiveCursors, { cursors, units: "px", motion: false }));
  const layer = m.el.querySelector(".m-cursors");
  assert.equal(layer.getAttribute("aria-hidden"), "true");
  const [a, b] = m.el.querySelectorAll(".m-cursor");
  assert.equal(a.getAttribute("data-cursor"), "u1");
  assert.equal(a.getAttribute("data-m-color"), peerColor("u1"));
  assert.equal(a.querySelector(".m-cursor-name").textContent, "Ayşe");
  assert.match(a.style.transform, /translate3d\(10px, 20px/);
  assert.ok(a.querySelector(".m-cursor-arrow"));
  assert.ok(b.classList.contains("is-caret") && b.querySelector(".m-cursor-caret"));
  m.dispose();
});

test("LiveCursors: live moves keep the node; motion off jumps; leaving ids go", async () => {
  const cursors = signal([{ id: "u1", name: "Ayşe", x: 10, y: 20 }]);
  const m = mount(() => h(LiveCursors, { cursors, units: "px", motion: false }));
  const el = m.el.querySelector(".m-cursor");
  cursors.set([{ id: "u1", name: "Ayşe", x: 100, y: 120, selection: [{ x: 0, y: 0, width: 40, height: 10 }], chat: "hi!" }]);
  await tick();
  assert.equal(m.el.querySelector(".m-cursor"), el, "same node");
  assert.match(el.style.transform, /translate3d\(100px, 120px/);
  assert.equal(m.el.querySelectorAll(".m-cursor-rect").length, 1);
  assert.equal(el.querySelector(".m-cursor-chat").textContent, "hi!");
  cursors.set([]);
  await tick();
  assert.equal(m.el.querySelector(".m-cursor"), null);
  m.dispose();
});

test("LiveCursors: the api adds, chats, clicks and removes; parts off", async () => {
  let api = null;
  const ripples = [];
  const m = mount(() => h(LiveCursors, { units: "px", api: (a) => { api = a; }, tags: false, chat: false, ripple: (el, phase) => { ripples.push(phase); } }));
  api.peerCursor("x", { name: "Ece", x: 5, y: 5 });
  assert.deepEqual(api.ids(), ["x"]);
  assert.equal(m.el.querySelector(".m-cursor-tag"), null);
  api.say("x", "hello");
  assert.equal(m.el.querySelector(".m-cursor-chat").textContent, "");
  api.click("x");
  assert.deepEqual(ripples, ["ripple"]);
  api.peerCursor("x", null);
  await tick(); await tick();
  assert.deepEqual(api.ids(), []);
  m.dispose();
});

test("LiveCursors: own pointer drawing and tag; announce joins", async () => {
  const cursors = signal([]);
  const m = mount(() => h(LiveCursors, { cursors, units: "px", pointer: (c) => h("i", { class: "own-ptr" }, c.name), tags: (c) => h("b", { class: "own-tag" }, c.id), announce: true, motion: false }));
  cursors.set([{ id: "u9", name: "Can", x: 1, y: 1 }]);
  await tick();
  assert.equal(m.el.querySelector(".own-ptr").textContent, "Can");
  assert.equal(m.el.querySelector(".own-tag").textContent, "u9");
  m.dispose();
});

test("trackCursor: throttled positions in ratio units, null on leave", () => {
  const area = document.createElement("div");
  area.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 });
  document.body.appendChild(area);
  const got = [];
  const stop = trackCursor(area, { onMove: (p) => got.push(p), throttle: 0 });
  const ev = (type, x, y) => { const e = new Event(type); e.clientX = x; e.clientY = y; area.dispatchEvent(e); };
  ev("pointermove", 100, 50);
  ev("pointerleave", 0, 0);
  assert.deepEqual(got, [{ x: 0.5, y: 0.5 }, null]);
  stop();
});
