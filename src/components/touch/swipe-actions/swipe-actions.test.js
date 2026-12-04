import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { SwipeActions } = await import("./index.ts");
const { setHapticDriver } = await import("../../../behaviors/haptic/index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const ev = (type, x, y = 0, t = 0) => { const e = new globalThis.Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: "touch", timeStamp: t }); return e; };
// a slow drag (no fling) from x0 to x1
const drag = (el, x0, x1) => { el.dispatchEvent(ev("pointerdown", x0, 0, 0)); el.dispatchEvent(ev("pointermove", x0 + Math.sign(x1 - x0) * 10, 0, 500)); el.dispatchEvent(ev("pointermove", x1, 0, 1000)); el.dispatchEvent(ev("pointerup", x1, 0, 2000)); };

test("SwipeActions: swiping reveals the side's actions and snaps open; a tap closes; the actions run", async () => {
  const log = [];
  const m = mount(() => h(SwipeActions, {
    leading: [{ label: "Read", onSelect: () => log.push("read") }],
    trailing: [{ label: "Delete", destructive: true, onSelect: () => log.push("delete") }, { label: "Archive", onSelect: () => log.push("archive") }],
    full: false, onOpenChange: (s) => log.push(`open:${s}`), motion: false,
  }, h("p", null, "Message")));
  const root = m.el.querySelector(".m-swipe");
  const row = root.querySelector(".m-swipe-row");
  const trailing = root.querySelector(".m-swipe-trailing");
  assert.ok(trailing.hasAttribute("inert"), "hidden actions are out of the tab order");
  assert.equal(trailing.getAttribute("data-m-color"), "danger", "destructive outermost action: the danger fill");
  drag(row.firstChild, 200, 80);
  assert.ok(root.classList.contains("is-open-trailing"));
  assert.equal(trailing.hasAttribute("inert"), false);
  const acts = trailing.querySelectorAll(".m-swipe-act");
  assert.equal(acts[0].textContent, "Delete");
  assert.ok(acts[0].classList.contains("is-destructive"));
  acts[1].click();
  await tick(); await tick();
  assert.deepEqual(log, ["open:trailing", "archive", "open:null"]);
  // leading
  drag(row.firstChild, 0, 150);
  assert.ok(root.classList.contains("is-open-leading"));
  let clicks = 0;
  row.firstChild.addEventListener("click", () => clicks++);
  row.firstChild.dispatchEvent(ev("pointerdown", 10, 0)); row.firstChild.dispatchEvent(ev("pointerup", 10, 0)); row.firstChild.click();
  assert.equal(clicks, 0, "the tap on an open row only closes it");
  assert.equal(root.classList.contains("is-open-leading"), false);
  m.dispose();
});

test("SwipeActions: a full swipe runs the outermost action with a haptic; one open row per group", async () => {
  const log = [], buzz = [];
  setHapticDriver((k) => buzz.push(k));
  const m = mount(() => [
    h(SwipeActions, { trailing: [{ label: "Delete", onSelect: () => log.push("a-delete") }], motion: false, onAction: (s, i) => log.push(`${s}${i}`) }, h("p", null, "A")),
    h(SwipeActions, { trailing: [{ label: "Delete", onSelect: () => log.push("b-delete") }], motion: false }, h("p", null, "B")),
  ]);
  const [a, b] = m.el.querySelectorAll(".m-swipe");
  // no layout in the test DOM: the row counts as 360 px wide, full at 60 %
  drag(a.querySelector(".m-swipe-row p"), 300, 20);
  await tick(); await tick();
  assert.deepEqual(log, ["a-delete", "trailing0"]);
  assert.deepEqual(buzz, ["medium"]);
  assert.equal(a.classList.contains("is-open-trailing"), false, "closed again after the action");
  drag(a.querySelector(".m-swipe-row p"), 200, 120);
  assert.ok(a.classList.contains("is-open-trailing"));
  drag(b.querySelector(".m-swipe-row p"), 200, 120);
  assert.ok(b.classList.contains("is-open-trailing"));
  assert.equal(a.classList.contains("is-open-trailing"), false, "opening B closed A");
  setHapticDriver(null);
  m.dispose();
});

test("SwipeActions: keyboard menu lists every action; controlled open; disabled; Escape closes", async () => {
  const log = [];
  let setOpen;
  const { signal } = await import("../../../core/reactive.ts");
  const m = mount(() => {
    const open = signal(null); setOpen = open.set;
    return [
      h(SwipeActions, { open, leading: [{ label: "Pin", onSelect: () => log.push("pin"), keepOpen: true }], trailing: [{ label: "Delete", destructive: true, onSelect: () => log.push("del") }], labels: { menu: "Row actions" }, motion: false, group: false }, h("p", null, "A")),
      h(SwipeActions, { disabled: true, trailing: [{ label: "Delete" }], group: false }, h("p", null, "B")),
    ];
  });
  const [a, b] = m.el.querySelectorAll(".m-swipe");
  const menuBtn = a.querySelector(".m-swipe-menu");
  assert.equal(menuBtn.getAttribute("aria-label"), "Row actions");
  menuBtn.click();
  await tick();
  const items = [...document.querySelectorAll('[role="menu"] [role="menuitem"]')];
  assert.deepEqual(items.map((x) => x.textContent), ["Pin", "Delete"]);
  items[0].click();
  await tick();
  assert.deepEqual(log, ["pin"]);
  setOpen("leading");
  assert.ok(a.classList.contains("is-open-leading"));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(a.classList.contains("is-open-leading"), false);
  drag(b.querySelector(".m-swipe-row p"), 200, 60);
  assert.equal(b.classList.contains("is-open-trailing"), false, "disabled: no swipe");
  assert.ok(b.querySelector(".m-swipe-menu").disabled);
  m.dispose();
});
