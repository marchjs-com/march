import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { OrgChart, tidyTree, mindLayout, elbowPath, curvePath, nearestBox } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k, init = {}) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
const q = (root, k) => root.querySelector(`[data-key="${k}"]`);

const src = { key: (n) => n.id, children: (n) => n.kids, size: () => [100, 40] };
const T = { id: "a", kids: [{ id: "b", kids: [{ id: "d" }, { id: "e" }] }, { id: "c" }] };

test("tree layout: a parent is centred over its children, levels line up, collapsed subtrees take no room, RTL mirrors", () => {
  const L = tidyTree([T], src, { gap: 20, levelGap: 50, padding: 0 });
  const p = (k) => L.byKey.get(k);
  assert.deepEqual(L.nodes.map((n) => n.key), ["a", "b", "d", "e", "c"], "pre-order");
  assert.equal(p("d").y, p("e").y);
  assert.equal(p("b").y, 90);
  assert.equal(p("b").x + 50, (p("d").x + p("e").x + 100) / 2, "b centred over d and e");
  assert.equal(L.width, 340);
  assert.deepEqual([p("b").pos, p("b").of, p("b").parent, p("b").branch], [1, 2, "a", true]);
  const C = tidyTree([T], src, { gap: 20, levelGap: 50, padding: 0, collapsed: (k) => k === "b" });
  assert.equal(C.byKey.get("d"), undefined);
  assert.equal(C.byKey.get("b").collapsed, true);
  assert.equal(C.width, 220);
  const R = tidyTree([T], src, { gap: 20, levelGap: 50, padding: 0, rtl: true });
  assert.equal(R.byKey.get("c").x, 0, "first child on the right in RTL");
  const H = tidyTree([T], src, { direction: "right", gap: 10, levelGap: 30, padding: 0 });
  assert.equal(H.byKey.get("b").x, 130);
  assert.ok(H.byKey.get("d").y < H.byKey.get("e").y);
  // a cycle in the data is drawn once
  const loop = { id: "x", kids: [] }; loop.kids.push(loop);
  assert.equal(tidyTree([loop], src).nodes.length, 1);
});

test("tree layout: mind map sides, connector paths, nearest box by direction", () => {
  const root = { id: "r", kids: [{ id: "1" }, { id: "2" }, { id: "3" }, { id: "4" }] };
  const M = mindLayout(root, src, { padding: 0 });
  const r = M.byKey.get("r");
  const right = M.nodes.filter((n) => n.depth === 1 && n.x > r.x), left = M.nodes.filter((n) => n.depth === 1 && n.x < r.x);
  assert.equal(right.length, 2);
  assert.equal(left.length, 2);
  assert.ok(left.every((n) => n.side === -1) && right.every((n) => n.side === 1));
  assert.equal(mindLayout(root, src, { sides: "right" }).nodes.filter((n) => n.side === -1).length, 0);
  const a = { x: 0, y: 0, w: 100, h: 40 }, b = { x: 200, y: 100, w: 100, h: 40 };
  assert.match(elbowPath(a, b, "down"), /^M50 40V/);
  assert.equal(elbowPath(a, { x: 0, y: 100, w: 100, h: 40 }, "down"), "M50 40V100");
  assert.match(elbowPath(a, b, "right"), /^M100 20H/);
  assert.match(curvePath(a, b), /^M100 20C/);
  const boxes = [{ key: "o", ...a }, { key: "r", x: 200, y: 0, w: 100, h: 40 }, { key: "d", x: 0, y: 100, w: 100, h: 40 }];
  assert.equal(nearestBox(boxes[0], boxes, "right").key, "r");
  assert.equal(nearestBox(boxes[0], boxes, "down").key, "d");
  assert.equal(nearestBox(boxes[0], boxes, "left"), undefined);
});

const ORG = { id: "ceo", name: "Ada Yılmaz", title: "CEO", reports: [
  { id: "cto", name: "Burak Kaya", title: "CTO", reports: [{ id: "dev", name: "Can Demir", title: "Developer" }, { id: "qa", name: "Deniz Ak", title: "QA" }] },
  { id: "cfo", name: "Ece Tan", title: "CFO" },
] };

test("OrgChart: a tree of cards with the tree pattern; counts toggle reports; selection lights the path", async () => {
  const sel = signal(null), picked = [];
  const m = mount(() => h(OrgChart, { data: ORG, selected: sel, setSelected: (v) => sel.set(v), onSelect: (p) => picked.push(p.id), motion: false }));
  await tick();
  const tree = m.el.querySelector("[role=tree]");
  assert.equal(tree.getAttribute("aria-label"), "Organization chart");
  const nodes = () => [...m.el.querySelectorAll(".m-orgc-node")];
  assert.equal(nodes().length, 5);
  const ceo = nodes()[0];
  assert.equal(ceo.getAttribute("role"), "treeitem");
  assert.equal(ceo.getAttribute("aria-level"), "1");
  assert.equal(ceo.getAttribute("aria-expanded"), "true");
  assert.equal(ceo.getAttribute("tabindex"), "0", "one tab stop");
  assert.equal(nodes()[1].getAttribute("tabindex"), "-1");
  assert.match(ceo.getAttribute("aria-label"), /Ada Yılmaz, CEO, 2 reports/);
  assert.match(ceo.style.getPropertyValue("transform"), /translate\(/);
  assert.equal(m.el.querySelectorAll(".m-orgc-link").length, 4);
  // the count badge collapses the CTO's reports
  const cto = q(m.el, "cto");
  cto.querySelector(".m-orgc-count").click();
  await tick();
  assert.equal(nodes().length, 3);
  assert.equal(cto.getAttribute("aria-expanded"), "false");
  // keyboard: Right on a collapsed node opens it; Right again goes to the first report; Enter selects
  cto.dispatchEvent(key("ArrowRight"));
  await tick();
  assert.equal(nodes().length, 5);
  cto.dispatchEvent(key("ArrowRight"));
  await tick();
  const dev = q(m.el, "dev");
  assert.equal(dev.getAttribute("tabindex"), "0");
  dev.dispatchEvent(key("Enter"));
  assert.equal(sel(), "dev");
  assert.deepEqual(picked, ["dev"]);
  await tick();
  assert.ok(cto.classList.contains("is-path"), "the chain of managers lights up");
  assert.ok(dev.classList.contains("is-selected"));
  assert.equal(m.el.querySelectorAll(".m-orgc-link.is-path").length, 2);
  // Left goes back to the manager, Left again closes it
  dev.dispatchEvent(key("ArrowLeft"));
  await tick();
  assert.equal(cto.getAttribute("tabindex"), "0");
  cto.dispatchEvent(key("ArrowLeft"));
  await tick();
  assert.equal(nodes().length, 3);
  m.dispose();
});

test("OrgChart: depth, own node, direction, labels; re-parent by keyboard; bind:collapsed", async () => {
  const moves = [];
  const m = mount(() => h(OrgChart, { data: ORG, depth: 1, direction: "right", toolbar: false, motion: false, onMove: (id, to) => moves.push([id, to]),
    node: (p, s) => h("b", { class: "own" }, `${p.name}${s.collapsed ? " +" : ""}`), labels: { chart: "Şema", reports: (n) => `${n} kişi` } }));
  await tick();
  assert.ok(m.el.querySelector(".m-orgc-right"));
  assert.equal(m.el.querySelector("[role=tree]").getAttribute("aria-label"), "Şema");
  assert.equal(m.el.querySelectorAll(".m-orgc-node").length, 3, "depth 1: the CTO's reports start closed");
  assert.equal(q(m.el, "cto").querySelector(".own").textContent, "Burak Kaya +");
  assert.match(q(m.el, "ceo").getAttribute("aria-label"), /2 kişi/);
  assert.equal(m.el.querySelector(".m-orgc-search"), null);
  const cfo = q(m.el, "cfo");
  cfo.dispatchEvent(key("x", { ctrlKey: true }));
  assert.ok(cfo.classList.contains("is-moving"));
  cfo.dispatchEvent(key("ArrowUp"));
  const cto = q(m.el, "cto");
  assert.ok(cto.classList.contains("is-drop"));
  cto.dispatchEvent(key("Enter"));
  assert.deepEqual(moves, [["cfo", "cto"]]);
  // already reporting there: nothing happens
  cto.dispatchEvent(key("x", { ctrlKey: true }));
  q(m.el, "ceo").dispatchEvent(key("Enter"));
  assert.deepEqual(moves, [["cfo", "cto"]]);
  m.dispose();
  const closed = signal(undefined);
  const m2 = mount(() => h(OrgChart, { data: ORG, collapsed: closed, setCollapsed: (v) => closed.set(v), toolbar: false, motion: false }));
  await tick();
  q(m2.el, "ceo").querySelector(".m-orgc-count").click();
  assert.deepEqual(closed(), ["ceo"]);
  m2.dispose();
});

test("OrgChart: search highlights matches and says how many", async () => {
  const m = mount(() => h(OrgChart, { data: ORG, motion: false }));
  await tick();
  const input = m.el.querySelector(".m-orgc-search input");
  input.value = "de"; input.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 300));
  assert.ok(q(m.el, "dev").classList.contains("is-match"));
  assert.ok(q(m.el, "qa").classList.contains("is-match"), "Deniz");
  assert.match(m.el.querySelector(".m-orgc-found").textContent, /2 found/);
  m.dispose();
});

test("glideLayout: a layout change starts a tween from the current place; new nodes grow from their parent; motion off jumps", async () => {
  const { glideLayout } = await import("../structure.ts");
  setReducedMotion(false);
  const open = signal(false);
  const T2 = { id: "a", kids: [{ id: "b" }, { id: "c" }] };
  const layout = () => tidyTree([T2], src, { collapsed: (k) => k === "a" && !open(), padding: 0 });
  const g = glideLayout(layout, true);
  assert.equal(g.progress(), 1, "the first layout shows at once");
  open.set(true);
  assert.equal(g.progress(), 0, "a tween started");
  const b = g.box("b");
  assert.ok(b.alpha < 1 && b.w < 100, "a new node grows out of its parent");
  const off = glideLayout(layout, false);
  open.set(false); open.set(true);
  assert.equal(off.progress(), 1);
  setReducedMotion(true);
});
