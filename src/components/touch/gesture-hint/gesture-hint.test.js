import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const { GestureHint, showGestureHint, GESTURE_KINDS } = await import("./index.ts");
const { layers } = await import("../../../dom/portal.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const ticks = async (n = 4) => { for (let i = 0; i < n; i++) await tick(); };
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const press = (el) => el.dispatchEvent(new globalThis.Event("pointerdown", { bubbles: true, cancelable: true }));
const layer = () => layers().at(-1)?.el;

test("GestureHint: shows a finger on the wrapped target in an fx layer, captioned; the first press on the target closes it", async () => {
  const reasons = [];
  const m = mount(() => h(GestureHint, { gesture: "double-tap", delay: 0, onClose: (r) => reasons.push(r) }, h("button", { class: "target" }, "Like")));
  await ticks();
  const target = m.el.querySelector(".target");
  const l = layer();
  assert.equal(layers().at(-1).kind, "fx");
  assert.ok(l.querySelector(".m-gh-finger .m-gh-hand"), "the hand drawing");
  assert.equal(l.querySelectorAll(".m-gh-ripple").length, 2, "a ripple per tap");
  const cap = l.querySelector(".m-gh-caption");
  assert.equal(cap.querySelector(".m-gh-text").textContent, "Double tap");
  assert.ok(target.getAttribute("aria-describedby").includes(cap.id));
  press(target);
  await ticks();
  assert.deepEqual(reasons, ["interact"]);
  assert.equal(document.querySelector(".m-gh-caption"), null);
  assert.equal(target.getAttribute("aria-describedby"), null);
  m.dispose();
});

test("GestureHint: every gesture draws; swipe and scroll get a trail, drag a path, pinch two touch points", async () => {
  const box = document.createElement("div");
  document.body.appendChild(box);
  for (const g of GESTURE_KINDS) {
    const close = showGestureHint(box, { gesture: g, delay: 0 });
    try {
      await ticks();
      const l = layer();
      assert.equal(l.querySelector(".m-gh-layer").dataset.gesture, g === "swipe-start" ? "swipe-left" : g === "swipe-end" ? "swipe-right" : g, g);
      if (g.startsWith("swipe") || g === "scroll") assert.ok(l.querySelector(".m-gh-trail"), `${g} trail`);
      if (g === "drag") assert.ok(l.querySelector(".m-gh-path polyline"), "drag path");
      if (g.startsWith("pinch")) assert.equal(l.querySelectorAll(".m-gh-dot").length, 2, g);
      else assert.equal(l.querySelectorAll(".m-gh-finger").length, 1, g);
    } finally {
      close();
      await ticks();
    }
  }
  box.remove();
});

test("GestureHint: remember + a replaceable store: 'Don't show again' saves, and it never shows again", async () => {
  const saved = new Map();
  const store = { get: (k) => saved.get(k), set: (k, v) => saved.set(k, v) };
  const m = mount(() => h(GestureHint, { gesture: "swipe-left", delay: 0, remember: "inbox", store, labels: { never: "Never", gotIt: "OK!" }, caption: "Swipe to archive" }, h("div", { class: "row" }, "mail")));
  await ticks();
  const l = layer();
  assert.equal(l.querySelector(".m-gh-text").textContent, "Swipe to archive");
  assert.equal(l.querySelector(".m-gh-ok").textContent, "OK!");
  l.querySelector(".m-gh-never").click();
  await ticks();
  assert.equal(saved.get("m.gesture.inbox"), true);
  m.dispose();
  const again = mount(() => h(GestureHint, { delay: 0, remember: "inbox", store }, h("div", null, "mail")));
  await ticks();
  assert.equal(document.querySelector(".m-gh-caption"), null, "learned: not shown");
  again.dispose();
});

test("GestureHint: controlled open, Got it, Escape, off parts, still pose, own figure, left hand", async () => {
  const open = signal(true);
  const reasons = [];
  const m = mount(() => h(GestureHint, { open, setOpen: (v) => open.set(v), delay: 0, gesture: "tap", motion: false, ripple: false, hand: "left", size: 40, figure: () => h("i", { class: "own" }), onClose: (r) => reasons.push(r), class: "mine" }, h("span", null, "x")));
  await ticks();
  let l = layer();
  assert.ok(l.querySelector(".m-gh-layer.mine.is-still"));
  assert.ok(l.querySelector(".m-gh.is-left .m-gh-finger .own"));
  assert.equal(l.querySelector(".m-gh-ripple"), null);
  assert.match(l.querySelector(".m-gh-finger").style.getPropertyValue("transform"), /scale\(0\.86\)/, "the still pose: pressed");
  l.querySelector(".m-gh-ok").click();
  await ticks();
  assert.equal(open(), false);
  open.set(true);
  await ticks();
  assert.ok(document.querySelector(".m-gh-caption"), "opened again");
  document.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await ticks();
  assert.deepEqual(reasons, ["dismiss", "escape"]);
  m.dispose();
  const n = mount(() => h(GestureHint, { delay: 0, caption: false, closeButton: false, trail: false, gesture: "swipe-up" }, h("span", null, "y")));
  await ticks();
  l = layer();
  assert.equal(l.querySelector(".m-gh-caption"), null);
  assert.equal(l.querySelector(".m-gh-trail"), null);
  n.dispose();
});
