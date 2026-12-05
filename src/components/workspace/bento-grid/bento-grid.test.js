import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom, Event } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const B = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k, init = {}) => { const e = new Event("keydown", { bubbles: true, cancelable: true }); Object.assign(e, { key: k, ...init }); return e; };

const TILES = [
  { id: "sales", span: "2x2", title: "Sales", body: "₺1.2M", color: "brand-orange" },
  { id: "users", title: "Users", body: "12,400", icon: "👥" },
  { id: "docs", span: { cols: 1, rows: 2 }, title: "Docs", href: "/docs" },
  { id: "ping", title: "Ping", onClick: () => {} },
];

test("BentoGrid: helpers — parseSpan and bentoColumns", () => {
  assert.deepEqual(B.parseSpan("2x1"), { cols: 2, rows: 1 });
  assert.deepEqual(B.parseSpan({ cols: 0, rows: 3.4 }), { cols: 1, rows: 3 });
  assert.deepEqual(B.parseSpan(undefined), { cols: 1, rows: 1 });
  assert.equal(B.bentoColumns(800, 180, 12), 4);
  assert.equal(B.bentoColumns(100, 180, 12), 1);
});

test("BentoGrid: tiles as cards with spans, parts, colour, link and button tiles; columns prop; reveal off", async () => {
  setReducedMotion(true);
  const m = mount(() => h(B.BentoGrid, { tiles: TILES, columns: 3, gap: 8, rowHeight: 120 }));
  const grid = m.el.querySelector(".m-bento");
  assert.equal(grid.getAttribute("role"), "group");
  assert.equal(grid.getAttribute("aria-label"), "Tiles");
  assert.ok(grid.classList.contains("is-dense"));
  assert.ok(!grid.classList.contains("is-waiting"), "reduced motion: no entrance");
  assert.equal(grid.style.getPropertyValue("--m-bento-cols"), "3");
  assert.equal(grid.style.getPropertyValue("--m-bento-row"), "120px");
  const tiles = [...grid.querySelectorAll(".m-bento-tile")];
  assert.deepEqual(tiles.map((x) => x.dataset.key), ["sales", "users", "docs", "ping"]);
  assert.equal(tiles[0].style.getPropertyValue("--m-bento-c"), "2");
  assert.equal(tiles[0].style.getPropertyValue("--m-bento-r"), "2");
  assert.equal(tiles[0].getAttribute("data-m-color"), "brand-orange");
  assert.equal(tiles[1].querySelector(".m-bento-icon").textContent, "👥");
  assert.equal(tiles[2].querySelector("a.m-bento-hit").getAttribute("href"), "/docs");
  assert.ok(tiles[3].querySelector("button.m-bento-hit"));
  assert.equal(grid.querySelector(".m-bento-resize"), null, "no handles outside edit mode");
  m.dispose();
  setReducedMotion(null);
});

test("BentoGrid: edit mode — keyboard resize and reorder, onChange; uncontrolled keeps its own layout; spans clamp to columns", async () => {
  setReducedMotion(true);
  const edit = signal(true), changes = [];
  const m = mount(() => h(B.BentoGrid, { tiles: TILES, columns: 2, editable: edit, maxSpan: { cols: 2, rows: 2 } }));
  const grid = m.el.querySelector(".m-bento");
  assert.ok(grid.classList.contains("is-editing"));
  const tile = (id) => grid.querySelector(`[data-key="${id}"]`);
  const users = tile("users");
  assert.equal(users.getAttribute("tabindex"), "0");
  assert.match(users.getAttribute("aria-description"), /Shift and the arrow keys resize/);
  // Shift + ArrowRight: wider (uncontrolled: the grid keeps it)
  users.dispatchEvent(key("ArrowRight", { shiftKey: true }));
  await tick();
  assert.equal(tile("users").style.getPropertyValue("--m-bento-c"), "2");
  tile("users").dispatchEvent(key("ArrowRight", { shiftKey: true }));
  await tick();
  assert.equal(tile("users").style.getPropertyValue("--m-bento-c"), "2", "clamped to maxSpan / columns");
  assert.equal(m.el.querySelector(".m-bento-said").textContent, "2 columns × 1 rows");
  // the handle: ArrowDown makes it taller
  const handle = tile("users").querySelector(".m-bento-resize");
  assert.equal(handle.getAttribute("aria-label"), "Resize Users");
  handle.dispatchEvent(key("ArrowDown"));
  await tick();
  assert.equal(tile("users").style.getPropertyValue("--m-bento-r"), "2");
  // keyboard reorder through the sortable behavior
  const docs = tile("docs");
  docs.focus();
  docs.dispatchEvent(key(" ")); docs.dispatchEvent(key("Home")); docs.dispatchEvent(key(" "));
  await tick();
  assert.deepEqual([...grid.querySelectorAll(".m-bento-tile")].map((x) => x.dataset.key), ["docs", "sales", "users", "ping"]);
  // leaving edit mode removes the handles and the hint
  edit.set(false);
  await tick();
  assert.equal(grid.querySelector(".m-bento-resize"), null);
  assert.equal(tile("docs").getAttribute("aria-description"), null);
  m.dispose();
  // controlled: onChange gets the layout, the given tiles stay until the app changes them
  const m2 = mount(() => h(B.BentoGrid, { tiles: TILES, columns: 4, editable: true, onChange: (t) => changes.push(t) }));
  m2.el.querySelector('[data-key="ping"]').dispatchEvent(key("ArrowDown", { shiftKey: true }));
  assert.equal(changes.length, 1);
  assert.equal(changes[0][3].span, "1x2");
  m2.dispose();
  setReducedMotion(null);
});

test("BentoGrid: entrance waits for view and plays per tile; own reveal and own hover; render", async () => {
  const revealed = [], hovered = [];
  const m = mount(() => h(B.BentoGrid, { tiles: TILES.slice(0, 2), reveal: (el, i) => { revealed.push(i); }, hover: (el) => { hovered.push(el.dataset.key); },
    render: (t, i) => h("p", { class: "own" }, `${i}:${t.id}`), labels: { grid: "Pano" } }));
  await tick();
  assert.deepEqual(revealed, [0, 1], "no IntersectionObserver here: seen at once");
  assert.deepEqual(hovered, ["sales", "users"]);
  assert.equal(m.el.querySelector(".own").textContent, "0:sales");
  assert.equal(m.el.querySelector(".m-bento").getAttribute("aria-label"), "Pano");
  m.dispose();
  const m2 = mount(() => h(B.BentoGrid, { tiles: TILES, motion: false, hover: "lift" }));
  assert.ok(!m2.el.querySelector(".m-bento").classList.contains("m-bento-lift"), "motion off: no lift");
  m2.dispose();
});
