import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { OneHanded } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const ev = (type, x, y, t = 0) => { const e = new globalThis.Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerId: 1, timeStamp: t }); return e; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });

test("OneHanded: a swipe down on the edge zone slides the app down; Escape brings it back; announced", async () => {
  const seen = [];
  const m = mount(() => h(OneHanded, { offset: 200, onActiveChange: (v) => seen.push(v) }, h("p", null, "app")));
  await tick();
  const root = m.el.querySelector(".m-oh"), zone = root.querySelector(".m-oh-zone"), stage = root.querySelector(".m-oh-stage");
  assert.equal(stage.textContent, "app");
  zone.dispatchEvent(ev("pointerdown", 50, 0, 0));
  zone.dispatchEvent(ev("pointermove", 50, 20, 50));
  zone.dispatchEvent(ev("pointermove", 50, 60, 100));
  zone.dispatchEvent(ev("pointerup", 50, 60, 120));
  assert.ok(root.classList.contains("is-active"));
  assert.match(stage.style.getPropertyValue("transform"), /translate3d\(0, 200px, 0\)/);
  assert.equal(root.querySelector("[role=status]").textContent, "One-handed mode on");
  document.dispatchEvent(key("Escape"));
  assert.ok(!root.classList.contains("is-active"));
  assert.equal(stage.style.getPropertyValue("transform"), "");
  assert.equal(root.querySelector("[role=status]").textContent, "One-handed mode off");
  assert.deepEqual(seen, [true, false]);
  m.dispose();
});

test("OneHanded: a double tap on the handle toggles; Enter on the handle; the back area returns", async () => {
  const m = mount(() => h(OneHanded, { offset: 120 }, "app"));
  await tick();
  const root = m.el.querySelector(".m-oh"), handle = root.querySelector(".m-oh-handle");
  handle.dispatchEvent(ev("pointerdown", 5, 5, 1000)); handle.dispatchEvent(ev("pointerup", 5, 5, 1010));
  assert.ok(!root.classList.contains("is-active"), "one tap does nothing");
  handle.dispatchEvent(ev("pointerdown", 5, 5, 1200)); handle.dispatchEvent(ev("pointerup", 5, 5, 1210));
  assert.ok(root.classList.contains("is-active"), "a second tap within the window toggles");
  assert.equal(handle.getAttribute("aria-pressed"), "true");
  root.querySelector(".m-oh-back").click();
  assert.ok(!root.classList.contains("is-active"));
  handle.dispatchEvent(key("Enter"));
  assert.ok(root.classList.contains("is-active"));
  m.dispose();
});

test("OneHanded: bind:active, side narrows, the button, the guide, own labels, off parts", async () => {
  const on = signal(false);
  const m = mount(() => [
    h(OneHanded, { active: on, setActive: (v) => on.set(v), offset: 100, side: "end", narrow: 0.8, button: true, guide: true, labels: { toggle: "Reach", easy: "Rahat" }, motion: false }, "a"),
    h(OneHanded, { swipe: false, handle: false }, "b"),
  ]);
  await tick();
  const [a, b] = m.el.querySelectorAll(".m-oh");
  assert.ok(a.classList.contains("m-oh-side-end"));
  assert.ok(a.querySelector(".m-oh-guide svg ellipse"));
  assert.ok(a.textContent.includes("Rahat"));
  const btn = a.querySelector(".m-oh-toggle");
  assert.equal(btn.getAttribute("aria-label"), "Reach");
  btn.click();
  assert.equal(on(), true);
  await tick();
  assert.match(a.querySelector(".m-oh-stage").style.getPropertyValue("transform"), /scale\(0\.8\)/);
  on.set(false);
  await tick();
  assert.ok(!a.classList.contains("is-active"));
  assert.equal(b.querySelector(".m-oh-zone"), null);
  assert.equal(b.querySelector(".m-oh-toggle"), null);
  assert.equal(b.querySelector(".m-oh-guide"), null);
  m.dispose();
});

test("OneHanded: disabled ignores the triggers", async () => {
  const m = mount(() => h(OneHanded, { disabled: true, offset: 100 }, "x"));
  await tick();
  const root = m.el.querySelector(".m-oh");
  root.querySelector(".m-oh-handle").dispatchEvent(key("Enter"));
  assert.ok(!root.classList.contains("is-active"));
  m.dispose();
});
