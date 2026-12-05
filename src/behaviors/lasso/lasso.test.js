import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const L = await import("./index.ts");

const ptr = (type, x, y, init = {}) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", button: 0, ...init }); return e; };
const key = (k, init = {}) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k, ...init }); return e; };

/** A 3 × 2 grid of 40 px tiles with 10 px gaps. */
function grid() {
  const box = document.createElement("div");
  box.tabIndex = 0;
  box.scrollLeft = 0; box.scrollTop = 0;
  for (let i = 0; i < 6; i++) {
    const t = document.createElement("div");
    t.setAttribute("data-key", `k${i}`);
    const x = (i % 3) * 50, y = Math.floor(i / 3) * 50;
    t.getBoundingClientRect = () => ({ left: x, top: y, right: x + 40, bottom: y + 40, width: 40, height: 40 });
    box.appendChild(t);
  }
  document.body.appendChild(box);
  return box;
}

test("lasso: pure helpers — boxesHit and combine (replace, add, toggle)", () => {
  const boxes = [{ left: 0, top: 0, right: 10, bottom: 10 }, { left: 20, top: 0, right: 30, bottom: 10 }];
  assert.deepEqual(L.boxesHit(boxes, { left: 5, top: 5, right: 22, bottom: 6 }), [0, 1]);
  assert.deepEqual(L.boxesHit(boxes, { left: 11, top: 0, right: 19, bottom: 10 }), []);
  const order = ["a", "b", "c"];
  assert.deepEqual(L.combine(order, ["a"], ["b"], "replace"), ["b"]);
  assert.deepEqual(L.combine(order, ["c"], ["a"], "add"), ["a", "c"]);
  assert.deepEqual(L.combine(order, ["a", "b"], ["b", "c"], "toggle"), ["a", "c"]);
});

test("lasso: dragging on empty space selects what the box touches; Shift adds; Escape restores; click clears", () => {
  const box = grid();
  let sel = ["k5"];
  const seen = [];
  const off = L.lasso(box, { selected: () => sel, onChange: (k) => { sel = k; seen.push(k.join(",")); } });
  box.dispatchEvent(ptr("pointerdown", 0, 0));
  document.dispatchEvent(ptr("pointermove", 60, 20));
  assert.ok(document.querySelector(".m-lasso-box"), "the box is drawn");
  assert.ok(box.classList.contains("is-lassoing"));
  assert.ok(box.children[1].classList.contains("is-lasso-hit"));
  document.dispatchEvent(ptr("pointerup", 60, 20));
  assert.deepEqual(sel, ["k0", "k1"], "replace");
  assert.equal(document.querySelector(".m-lasso-box"), null);
  // Shift adds
  box.dispatchEvent(ptr("pointerdown", 0, 45, { shiftKey: true }));
  document.dispatchEvent(ptr("pointermove", 10, 60));
  document.dispatchEvent(ptr("pointerup", 10, 60));
  assert.deepEqual(sel, ["k0", "k1", "k3"]);
  // Escape mid-drag restores
  box.dispatchEvent(ptr("pointerdown", 0, 0));
  document.dispatchEvent(ptr("pointermove", 140, 90));
  assert.equal(sel.length, 6, "live while it moves");
  document.dispatchEvent(key("Escape"));
  assert.deepEqual(sel, ["k0", "k1", "k3"]);
  // a press on an item never starts a lasso
  const before = seen.length;
  box.children[2].dispatchEvent(ptr("pointerdown", 105, 5));
  document.dispatchEvent(ptr("pointermove", 140, 90));
  document.dispatchEvent(ptr("pointerup", 140, 90));
  assert.equal(seen.length, before);
  // a click on empty space clears
  box.dispatchEvent(ptr("pointerdown", 45, 45));
  document.dispatchEvent(ptr("pointerup", 45, 45));
  assert.deepEqual(sel, []);
  off(); box.remove();
});

test("lasso: Ctrl+A selects all, Escape clears; live: false reports once on release", () => {
  const box = grid();
  let sel = [];
  const calls = [];
  const off = L.lasso(box, { selected: () => sel, onChange: (k) => { sel = k; calls.push(k.length); }, live: false });
  box.dispatchEvent(key("a", { ctrlKey: true }));
  assert.equal(sel.length, 6);
  box.dispatchEvent(key("Escape"));
  assert.deepEqual(sel, []);
  calls.length = 0;
  box.dispatchEvent(ptr("pointerdown", 0, 0));
  document.dispatchEvent(ptr("pointermove", 20, 20));
  document.dispatchEvent(ptr("pointermove", 60, 20));
  assert.deepEqual(calls, [], "nothing while it moves");
  document.dispatchEvent(ptr("pointerup", 60, 20));
  assert.deepEqual(calls, [2]);
  off(); box.remove();
});
