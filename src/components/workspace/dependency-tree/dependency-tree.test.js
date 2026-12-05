import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { DependencyTree } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

const shared = { name: "tslib", version: "2.6.2" };
const cyc = { name: "a-loop", version: "1.0.0", dependencies: [] };
cyc.dependencies.push({ name: "b-loop", version: "1.0.0", dependencies: [cyc] });
const APP = { name: "shop-app", version: "1.0.0", dependencies: [
  { name: "router", version: "4.2.0", status: "outdated", note: "^4.0.0", dependencies: [shared] },
  { name: "charts", version: "3.1.0", status: "vulnerable", dependencies: [shared, { name: "color", version: "1.0.0" }] },
  cyc,
  { name: "lint", version: "9.0.0", status: "dev" },
] };

test("DependencyTree: rows, summary counts, repeats and cycles are marked; statuses read", async () => {
  const m = mount(() => h(DependencyTree, { data: APP, depth: 9, motion: false }));
  await tick(); await tick();
  const sum = m.el.querySelector(".m-dep-sum").textContent;
  assert.match(sum, /8 packages/);
  assert.match(sum, /1 repeated/);
  assert.match(sum, /1 cycles/);
  assert.match(sum, /1 outdated/);
  assert.match(sum, /1 vulnerable/);
  const text = m.el.querySelector(".m-dep-tree").textContent;
  assert.match(text, /router/);
  assert.match(text, /4\.2\.0/);
  assert.match(text, /\^4\.0\.0/);
  assert.match(text, /deduped/);
  assert.match(text, /cycle/);
  assert.equal(m.el.querySelector("[role=tree]").getAttribute("aria-label"), "Dependencies");
  m.dispose();
});

test("DependencyTree: own statuses, labels, meta; dedupe off repeats in full; toolbar and summary off", async () => {
  const m = mount(() => h(DependencyTree, { data: APP, depth: 9, dedupe: false, toolbar: false, summary: false, motion: false,
    statuses: { dev: { label: "yalnız geliştirme", tone: "info" } }, labels: { tree: "Paketler" } }));
  await tick(); await tick();
  assert.equal(m.el.querySelector(".m-dep-bar"), null);
  assert.equal(m.el.querySelector(".m-dep-sum"), null);
  assert.equal(m.el.querySelector("[role=tree]").getAttribute("aria-label"), "Paketler");
  const text = m.el.querySelector(".m-dep-tree").textContent;
  assert.doesNotMatch(text, /deduped/);
  assert.match(text, /yalnız geliştirme/);
  m.dispose();
  const m2 = mount(() => h(DependencyTree, { data: APP, motion: false, meta: (d, p) => h("i", { class: "own" }, `${d.name}:${p.path.length}`) }));
  await tick(); await tick();
  assert.ok([...m2.el.querySelectorAll(".own")].some((x) => x.textContent === "router:2"));
  m2.dispose();
});

test("DependencyTree: bind:filter; choosing a row reports its path and shows breadcrumbs", async () => {
  const q = signal(""), picks = [];
  const m = mount(() => h(DependencyTree, { data: APP, depth: 9, filter: q, setFilter: (v) => q.set(v), onSelect: (p) => picks.push(p.path.join(" > ")), motion: false }));
  await tick(); await tick();
  const rows = [...m.el.querySelectorAll("[role=treeitem]")];
  const color = rows.find((r) => /color/.test(r.textContent));
  assert.ok(color);
  color.click();
  await tick();
  assert.deepEqual(picks, ["shop-app > charts > color"]);
  const crumbs = m.el.querySelector(".m-dep-path");
  assert.ok(crumbs);
  assert.match(crumbs.textContent, /shop-app.*charts.*color/);
  q.set("lint");
  await tick(); await tick();
  assert.match(m.el.querySelector(".m-dep-tree").textContent, /lint/);
  m.dispose();
});
