import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { MindMap } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k, init = {}) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
const q = (root, k) => root.querySelector(`[data-key="${k}"]`);
const TREE = { id: "c", text: "Trip", children: [
  { id: "a", text: "Packing", children: [{ id: "a1", text: "Clothes" }] },
  { id: "b", text: "Route", color: "cat-5" },
  { id: "d", text: "Budget", collapsed: true, children: [{ id: "d1", text: "Hotel" }, { id: "d2", text: "Food" }] },
] };

test("MindMap: topics in a tree, branches on both sides with their colours, folded branch shows its count", async () => {
  const m = mount(() => h(MindMap, { value: TREE, motion: false }));
  await tick();
  assert.equal(m.el.querySelector("[role=tree]").getAttribute("aria-label"), "Mind map");
  assert.equal(m.el.querySelectorAll(".m-mind-node").length, 5, "d1 and d2 folded");
  const center = q(m.el, "c");
  assert.ok(center.classList.contains("m-mind-d0"));
  assert.equal(center.getAttribute("tabindex"), "0");
  assert.equal(q(m.el, "b").getAttribute("data-m-color"), "cat-5", "own colour");
  assert.equal(q(m.el, "a").getAttribute("data-m-color"), "cat-1", "palette order");
  assert.equal(q(m.el, "a1").getAttribute("data-m-color"), "cat-1", "deeper topics take their branch's colour");
  const sides = ["a", "b", "d"].map((k) => q(m.el, k).classList.contains("is-start"));
  assert.ok(sides.includes(true) && sides.includes(false), "both sides");
  const fold = q(m.el, "d").querySelector(".m-mind-fold");
  assert.ok(fold);
  fold.click();
  await tick();
  assert.equal(m.el.querySelectorAll(".m-mind-node").length, 7);
  assert.equal(m.el.querySelectorAll(".m-mind-link").length, 6);
  q(m.el, "d").dispatchEvent(key(" "));
  await tick();
  assert.equal(m.el.querySelectorAll(".m-mind-node").length, 5, "Space folds again");
  m.dispose();
});

test("MindMap: Enter adds a sibling and renames it, Tab a child, Delete removes, Ctrl+Z undoes; bind:value", async () => {
  const v = signal(TREE), changes = [];
  const m = mount(() => h(MindMap, { value: v, setValue: (x) => v.set(x), onChange: () => changes.push(1), motion: false, labels: { newTopic: "Yeni" } }));
  await tick();
  q(m.el, "b").dispatchEvent(key("Enter"));
  await tick(); await tick();
  assert.equal(v().children.length, 4);
  assert.equal(v().children[2].text, "Yeni", "inserted after Route");
  const input = m.el.querySelector("input.m-mind-edit");
  assert.ok(input, "the new topic is renamed in place");
  input.value = "Tickets";
  input.dispatchEvent(key("Enter"));
  await tick();
  assert.equal(v().children[2].text, "Tickets");
  q(m.el, "a1").dispatchEvent(key("Tab"));
  await tick(); await tick();
  assert.equal(v().children[0].children[0].children.length, 1);
  m.el.querySelector("input.m-mind-edit")?.dispatchEvent(key("Escape"));
  await tick();
  q(m.el, "b").dispatchEvent(key("Delete"));
  await tick();
  assert.ok(!v().children.some((c) => c.id === "b"));
  q(m.el, "a").dispatchEvent(key("z", { ctrlKey: true }));
  await tick();
  assert.ok(v().children.some((c) => c.id === "b"), "undone");
  q(m.el, "a").dispatchEvent(key("y", { ctrlKey: true }));
  assert.ok(!v().children.some((c) => c.id === "b"), "redone");
  assert.ok(changes.length >= 5);
  m.dispose();
});

test("MindMap: readonly, own node, arrows move to the nearest topic in that direction, F2 / double click rename", async () => {
  const m = mount(() => h(MindMap, { value: TREE, readonly: true, motion: false, sides: "right", node: (n, s) => h("i", { class: "own" }, `${n.text}:${s.depth}`) }));
  await tick();
  assert.ok(m.el.querySelector(".m-mind.is-readonly"));
  assert.equal(q(m.el, "a").querySelector(".own").textContent, "Packing:1");
  assert.ok(["a", "b", "d"].every((k) => q(m.el, k).classList.contains("is-end")), "all on the right");
  const before = m.el.querySelectorAll(".m-mind-node").length;
  q(m.el, "a").dispatchEvent(key("Enter"));
  q(m.el, "a").dispatchEvent(key("F2"));
  q(m.el, "a").dispatchEvent(new globalThis.MouseEvent("dblclick", { bubbles: true }));
  await tick();
  assert.equal(m.el.querySelectorAll(".m-mind-node").length, before, "no edits");
  assert.equal(m.el.querySelector(".m-mind-edit"), null);
  m.dispose();
  // spatial arrows need real boxes: the layout gives them (transform), so the nearest topic is found from the layout
  const m2 = mount(() => h(MindMap, { value: TREE, motion: false, sides: "right" }));
  await tick();
  q(m2.el, "c").dispatchEvent(key("ArrowRight"));
  await tick();
  assert.notEqual(q(m2.el, "c").getAttribute("tabindex"), "0", "moved off the centre to a branch");
  m2.dispose();
});
