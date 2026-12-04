import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render } = await import("../../../index.ts");
const { ContextMenu } = await import("./index.ts");
await import("./hold.ts");

test("ContextMenu: right-click opens items for the target, Escape closes, Shift+F10 opens from the keyboard", async () => {
  const picked = [];
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => h(ContextMenu, { label: "Actions", items: (target) => [{ label: `Open ${target.dataset.name}`, onSelect: () => picked.push(target.dataset.name) }, "-", { label: "Delete", danger: true, onSelect: () => picked.push("del") }] },
    h("button", { type: "button", "data-name": "a" }, "A")), host);
  const btn = host.querySelector("button");
  btn.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
  await Promise.resolve();
  const menu = document.querySelector('[role="menu"]');
  assert.ok(menu, "menu opened");
  assert.equal(menu.getAttribute("aria-label"), "Actions");
  const items = menu.querySelectorAll('[role="menuitem"]');
  assert.equal(items[0].textContent, "Open a");
  items[0].click();
  assert.deepEqual(picked, ["a"]);
  assert.equal(document.querySelector('[role="menu"]'), null, "closed after a choice");
  btn.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true }));
  assert.ok(document.querySelector('[role="menu"]'));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(document.querySelector('[role="menu"]'), null);
  dispose();
});

test("ContextMenu: when() false leaves Shift+F10 / the Menu key to the browser (no preventDefault)", async () => {
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => h(ContextMenu, { when: () => false, items: () => [{ label: "Open", onSelect: () => {} }] }, h("button", { type: "button" }, "A")), host);
  const e = new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true, cancelable: true });
  host.querySelector("button").dispatchEvent(e);
  assert.equal(e.defaultPrevented, false);
  assert.equal(document.querySelector('[role="menu"]'), null);
  dispose();
});

const pev = (type, x, y, pointerType = "touch") => { const e = new globalThis.Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerId: 1, pointerType, timeStamp: 0 }); return e; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("ContextMenu: a touch hold opens the menu with a lifted copy and a haptic; a move scrolls instead; the mouse does not hold", async () => {
  const { setHapticDriver } = await import("../../../behaviors/haptic/index.ts");
  const buzz = [];
  setHapticDriver((k) => buzz.push(k));
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => h(ContextMenu, { longPress: 150, motion: false, items: (target) => [{ label: `Open ${target.textContent}`, onSelect: () => {} }] },
    h("ul", null, h("li", { id: "row-a" }, h("span", null, "A")), h("li", null, "B"))), host);
  await wait(0); // the hold part loads when the menu mounts
  const span = host.querySelector("span");
  // a finger that moves is a scroll: no menu
  span.dispatchEvent(pev("pointerdown", 5, 5)); span.dispatchEvent(pev("pointermove", 5, 40)); await wait(200); span.dispatchEvent(pev("pointerup", 5, 40));
  assert.equal(document.querySelector('[role="menu"]'), null);
  // the mouse never holds (it has the right click)
  span.dispatchEvent(pev("pointerdown", 5, 5, "mouse")); await wait(200); span.dispatchEvent(pev("pointerup", 5, 5, "mouse"));
  assert.equal(document.querySelector('[role="menu"]'), null);
  // a held finger
  span.dispatchEvent(pev("pointerdown", 5, 5)); await wait(200);
  const menu = document.querySelector('[role="menu"]');
  assert.ok(menu, "the hold opened the menu");
  assert.equal(menu.querySelector('[role="menuitem"]').textContent, "Open A");
  assert.deepEqual(buzz, ["medium"]);
  const copy = document.querySelector(".m-ctxmenu-lifted");
  assert.ok(copy, "the held list item is lifted");
  assert.equal(copy.tagName, "LI");
  assert.equal(copy.getAttribute("aria-hidden"), "true");
  assert.equal(copy.hasAttribute("id"), false, "the copy carries no duplicate id");
  // the browser's own long-press contextmenu event after the hold does not open a second menu
  span.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
  span.dispatchEvent(pev("pointerup", 5, 5));
  assert.equal(document.querySelectorAll('[role="menu"]').length, 1);
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(document.querySelector('[role="menu"]'), null);
  assert.equal(document.querySelector(".m-ctxmenu-lifted"), null, "the copy leaves with the menu");
  setHapticDriver(null);
  dispose();
});

test("ContextMenu: longPress false and preview false", async () => {
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => [
    h(ContextMenu, { longPress: false, items: () => [{ label: "X" }] }, h("p", { class: "a" }, "A")),
    h(ContextMenu, { longPress: 150, preview: false, items: () => [{ label: "Y" }] }, h("p", { class: "b" }, "B")),
  ], host);
  await wait(0);
  host.querySelector(".a").dispatchEvent(pev("pointerdown", 1, 1)); await wait(200); host.querySelector(".a").dispatchEvent(pev("pointerup", 1, 1));
  assert.equal(document.querySelector('[role="menu"]'), null);
  host.querySelector(".b").dispatchEvent(pev("pointerdown", 1, 1)); await wait(200); host.querySelector(".b").dispatchEvent(pev("pointerup", 1, 1));
  assert.ok(document.querySelector('[role="menu"]'));
  assert.equal(document.querySelector(".m-ctxmenu-lifted"), null);
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  dispose();
});


test("ContextMenu: menuClass lands on the panel, class on the host", async () => {
  const host = document.createElement("div"); document.body.appendChild(host);
  const dispose = render(() => h(ContextMenu, { class: "area", menuClass: "files-menu", items: () => [{ label: "Open", onSelect: () => {} }] }, h("button", { type: "button" }, "A")), host);
  assert.ok(host.querySelector(".m-ctxmenu.area"));
  host.querySelector("button").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 5, clientY: 5 }));
  await Promise.resolve();
  const menu = document.querySelector('[role="menu"]');
  assert.ok(menu.classList.contains("m-menu") && menu.classList.contains("files-menu"));
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  dispose();
});
