import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const S = await import("./index.ts");
const { locale } = await import("../../core/i18n.ts");
locale.set("en");
const { setReducedMotion } = await import("../../motion/env.ts");
setReducedMotion(true);

const ptr = (type, x, y) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", button: 0 }); return e; };
const key = (k) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); e.key = k; return e; };
const tick = () => new Promise((r) => setTimeout(r, 0));

/** A column of items 20 px tall at x 0–100, placed at `top`. */
function column(id, keys, left = 0) {
  const ul = document.createElement("ul");
  ul.setAttribute("data-sort-id", id);
  ul.getBoundingClientRect = () => ({ left, right: left + 100, top: 0, bottom: 200, width: 100, height: 200 });
  keys.forEach((k, i) => {
    const li = document.createElement("li");
    li.setAttribute("data-key", k); li.textContent = `Item ${k}`;
    li.getBoundingClientRect = () => ({ left, right: left + 100, top: i * 20, bottom: i * 20 + 20, width: 100, height: 20 });
    ul.appendChild(li);
  });
  document.body.appendChild(ul);
  return ul;
}

test("sortable: pure helpers — dropIndex by axis, reorder, applyDrop, applyTreeDrop", () => {
  const rows = [{ left: 0, right: 100, top: 0, bottom: 20 }, { left: 0, right: 100, top: 20, bottom: 40 }];
  assert.equal(S.dropIndex(rows, 5, 5), 0);
  assert.equal(S.dropIndex(rows, 5, 25), 1);
  assert.equal(S.dropIndex(rows, 5, 35), 2);
  const row = [{ left: 0, right: 50, top: 0, bottom: 20 }, { left: 50, right: 100, top: 0, bottom: 20 }];
  assert.equal(S.dropIndex(row, 30, 5, "x"), 1);
  assert.equal(S.dropIndex(row, 30, 5, "x", true), 1, "RTL counts from the right");
  assert.equal(S.dropIndex(row, 90, 5, "x", true), 0);
  const grid = [...row, { left: 0, right: 50, top: 20, bottom: 40 }];
  assert.equal(S.dropIndex(grid, 30, 30, "grid"), 3);
  assert.equal(S.dropIndex(grid, 10, 30, "grid"), 2);
  assert.deepEqual(S.reorder(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
  assert.deepEqual(S.reorder(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  const lists = { todo: [{ id: "a" }, { id: "b" }], done: [{ id: "c" }] };
  const next = S.applyDrop(lists, { key: "b", from: "todo", to: "done", fromIndex: 1, index: 0, keyboard: false }, (x) => x.id);
  assert.deepEqual(next.todo.map((x) => x.id), ["a"]);
  assert.deepEqual(next.done.map((x) => x.id), ["b", "c"]);
  assert.equal(lists.todo.length, 2, "the input is not changed");
  const tree = [{ id: "x", kids: [{ id: "y", kids: [] }] }, { id: "z", kids: [] }];
  const o = { key: (n) => n.id, children: (n) => n.kids, with: (n, kids) => ({ ...n, kids }) };
  const moved = S.applyTreeDrop(tree, { key: "z", from: "", to: "y", fromIndex: 1, index: 0, keyboard: false }, o);
  assert.deepEqual(moved.map((n) => n.id), ["x"]);
  assert.equal(moved[0].kids[0].kids[0].id, "z");
});

test("sortable: a pointer drag reports the drop; the drop line shows; Escape cancels", () => {
  const ul = column("list", ["a", "b", "c"]);
  const drops = [];
  const off = S.sortable(ul, { onDrop: (d) => drops.push(d), motion: false });
  const [a] = ul.children;
  document.elementFromPoint = () => ul.children[2];
  a.dispatchEvent(ptr("pointerdown", 10, 5));
  document.dispatchEvent(ptr("pointermove", 10, 30));
  assert.ok(a.classList.contains("is-sort-source"));
  assert.ok(ul.classList.contains("is-sort-over"));
  assert.ok(document.querySelector(".m-sort-ghost"), "a ghost follows the pointer");
  assert.ok(document.querySelector(".m-sort-line"), "a line shows where it lands");
  document.dispatchEvent(ptr("pointermove", 10, 55));
  document.dispatchEvent(ptr("pointerup", 10, 55));
  assert.equal(drops.length, 1);
  assert.deepEqual({ ...drops[0] }, { key: "a", from: "list", to: "list", fromIndex: 0, index: 2, keyboard: false });
  assert.ok(!a.classList.contains("is-sort-source"));
  assert.equal(document.querySelector(".m-sort-ghost"), null);
  assert.equal(document.querySelector(".m-sort-line"), null);
  // Escape cancels: no drop
  a.dispatchEvent(ptr("pointerdown", 10, 5));
  document.dispatchEvent(ptr("pointermove", 10, 55));
  document.dispatchEvent(key("Escape"));
  assert.equal(drops.length, 1);
  off(); ul.remove();
});

test("sortable: between containers of one group, accepts refuses, nested containers take the innermost", () => {
  const left = column("todo", ["a", "b"]), right = column("done", ["c"], 200);
  const drops = [], refused = [];
  S.sortable(left, { group: "board", onDrop: (d) => drops.push(["left", d.to]), motion: false });
  const offR = S.sortable(right, { group: "board", onDrop: (d) => drops.push(["right", d.to, d.index]), motion: false, accepts: (it) => { refused.push(it.key); return it.key !== "b"; } });
  document.elementFromPoint = () => right.children[0];
  left.children[0].dispatchEvent(ptr("pointerdown", 10, 5));
  document.dispatchEvent(ptr("pointermove", 210, 15));
  document.dispatchEvent(ptr("pointerup", 210, 15));
  assert.deepEqual(drops, [["right", "done", 1], ["left", "done"]], "target first, then the source with its own handler");
  drops.length = 0;
  left.children[1].dispatchEvent(ptr("pointerdown", 10, 25));
  document.dispatchEvent(ptr("pointermove", 210, 15));
  document.dispatchEvent(ptr("pointerup", 210, 15));
  assert.deepEqual(drops, [], "refused by accepts");
  assert.ok(refused.includes("b"));
  offR();
  // nested: an inner list inside an item of the outer list
  const outer = column("root", ["p", "q"]);
  const inner = document.createElement("ul");
  inner.setAttribute("data-sort-id", "p");
  outer.children[0].appendChild(inner);
  const got = [];
  S.sortable(outer, { group: "tree", onDrop: (d) => got.push(d.to), motion: false });
  S.sortable(inner, { group: "tree", onDrop: (d) => got.push(d.to), motion: false });
  document.elementFromPoint = () => inner;
  outer.children[1].dispatchEvent(ptr("pointerdown", 10, 25));
  document.dispatchEvent(ptr("pointermove", 10, 8));
  document.dispatchEvent(ptr("pointerup", 10, 8));
  assert.deepEqual(got, ["p", "p"], "the innermost container took it (and the source heard it)");
  // an item never drops into its own subtree
  got.length = 0;
  outer.children[0].dispatchEvent(ptr("pointerdown", 10, 5));
  document.dispatchEvent(ptr("pointermove", 10, 9));
  document.dispatchEvent(ptr("pointerup", 10, 9));
  assert.deepEqual(got, []);
  left.remove(); right.remove(); outer.remove();
});

test("sortable: keyboard — Space lifts, arrows move, Space drops and focus comes back; Escape puts back; announcements", async () => {
  const ul = column("list", ["a", "b", "c"]);
  const drops = [];
  const off = S.sortable(ul, { onDrop: (d) => drops.push(d), motion: false });
  const [a] = ul.children;
  assert.equal(a.getAttribute("tabindex"), "0", "items become focusable");
  assert.equal(a.getAttribute("aria-description"), "Press Space to move this item.");
  a.focus();
  a.dispatchEvent(key(" "));
  assert.ok(a.classList.contains("is-sort-lifted"));
  a.dispatchEvent(key("ArrowDown"));
  a.dispatchEvent(key("ArrowDown"));
  a.dispatchEvent(key("ArrowDown"));
  a.dispatchEvent(key(" "));
  assert.equal(drops.length, 1);
  assert.equal(drops[0].index, 2, "clamped to the end");
  assert.equal(drops[0].keyboard, true);
  assert.ok(!a.classList.contains("is-sort-lifted"));
  a.dispatchEvent(key("Enter"));
  a.dispatchEvent(key("ArrowDown"));
  a.dispatchEvent(key("Escape"));
  assert.equal(drops.length, 1, "Escape puts it back");
  await tick(); await tick();
  const { announcer } = await import("../../managers/announcer/index.ts");
  const said = announcer.history().map((m) => m.text);
  assert.ok(said.some((s) => /Item a lifted, position 1 of 3/.test(s)), said.join(" | "));
  assert.ok(said.some((s) => /put back/.test(s)));
  off(); ul.remove();
});

test("sortable: keyboard moves between containers of a group with the side arrows", () => {
  const l = column("todo", ["a"]), r = column("done", ["c", "d"], 200);
  const drops = [];
  const onDrop = (d) => drops.push(d);
  const o1 = S.sortable(l, { group: "g", onDrop, motion: false, labels: { lifted: () => "up", moved: () => "moved", dropped: () => "down" } });
  const o2 = S.sortable(r, { group: "g", onDrop, motion: false });
  const a = l.children[0];
  a.dispatchEvent(key(" "));
  a.dispatchEvent(key("ArrowRight"));
  a.dispatchEvent(key("End"));
  a.dispatchEvent(key(" "));
  assert.equal(drops.length, 1, "one handler shared: called once");
  assert.deepEqual([drops[0].from, drops[0].to, drops[0].index], ["todo", "done", 2]);
  o1(); o2(); l.remove(); r.remove();
});
