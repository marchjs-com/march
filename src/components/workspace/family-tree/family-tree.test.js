import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { FamilyTree } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (k) => new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
const q = (root, k) => root.querySelector(`[data-key="${k}"]`);

const FAMILY = { id: "ali", name: "Ali", born: 1940, died: 2012, partners: [{ id: "ayse", name: "Ayşe", born: 1944 }], children: [
  { id: "mehmet", name: "Mehmet", born: 1966, partners: [{ id: "zeynep", name: "Zeynep", born: 1968 }], children: [{ id: "can", name: "Can", born: 1995 }] },
  { id: "elif", name: "Elif", born: 1970, color: "cat-3" },
] };

test("FamilyTree: couples side by side, children below, years spoken; lineage lights up", async () => {
  const sel = signal(null), picked = [];
  const m = mount(() => h(FamilyTree, { data: FAMILY, selected: sel, setSelected: (v) => sel.set(v), onSelect: (p) => picked.push(p.id), motion: false }));
  await tick();
  assert.equal(m.el.querySelector("[role=tree]").getAttribute("aria-label"), "Family tree");
  assert.equal(m.el.querySelectorAll(".m-fam-unit").length, 4);
  assert.equal(m.el.querySelectorAll(".m-fam-card").length, 6);
  assert.equal(m.el.querySelectorAll(".m-fam-link").length, 3);
  assert.equal(q(m.el, "ali").getAttribute("aria-label"), "Ali, born 1940, died 2012");
  assert.equal(q(m.el, "ayse").getAttribute("aria-label"), "Ayşe, born 1944, partner of Ali");
  assert.equal(q(m.el, "ali").getAttribute("tabindex"), "0");
  assert.ok(q(m.el, "ali").textContent.includes("1940 – 2012"));
  assert.equal(q(m.el, "elif").getAttribute("data-m-color"), "cat-3");
  q(m.el, "mehmet").click();
  await tick();
  assert.equal(sel(), "mehmet");
  assert.deepEqual(picked, ["mehmet"]);
  assert.ok(q(m.el, "ali").classList.contains("is-lineage"), "ancestors");
  assert.ok(q(m.el, "can").classList.contains("is-lineage"), "descendants");
  assert.ok(!q(m.el, "elif").classList.contains("is-lineage"), "not an aunt");
  m.dispose();
});

test("FamilyTree: keyboard (down to children, up to parents, sideways to partners), folding, own card and labels", async () => {
  const m = mount(() => h(FamilyTree, { data: FAMILY, motion: false, labels: { tree: "Aile" }, person: (p, s) => h("b", { class: "own" }, `${p.name}/${s.generation}${s.partner ? "*" : ""}`) }));
  await tick();
  assert.equal(m.el.querySelector("[role=tree]").getAttribute("aria-label"), "Aile");
  assert.equal(q(m.el, "zeynep").querySelector(".own").textContent, "Zeynep/1*");
  q(m.el, "ali").dispatchEvent(key("ArrowRight"));
  await tick();
  assert.equal(q(m.el, "ayse").getAttribute("tabindex"), "0", "Right: the partner");
  q(m.el, "ayse").dispatchEvent(key("ArrowDown"));
  await tick();
  assert.equal(q(m.el, "mehmet").getAttribute("tabindex"), "0", "Down: the first child");
  q(m.el, "mehmet").dispatchEvent(key("ArrowUp"));
  await tick();
  assert.equal(q(m.el, "ali").getAttribute("tabindex"), "0", "Up: the parents");
  q(m.el, "ali").dispatchEvent(key("-"));
  await tick();
  assert.equal(m.el.querySelectorAll(".m-fam-unit").length, 1, "folded");
  assert.equal(q(m.el, "ali").getAttribute("aria-expanded"), "false");
  m.el.querySelector(".m-fam-count").click();
  await tick();
  assert.equal(m.el.querySelectorAll(".m-fam-unit").length, 4);
  m.dispose();
});
