import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { JobBoard } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const NOW = Date.UTC(2026, 11, 5);
const JOBS = [
  { id: "1", title: "Frontend engineer", team: "Product", location: "İstanbul", type: "full-time", remote: "hybrid", posted: "2026-12-02", tags: ["March", "TypeScript"] },
  { id: "2", title: "Product designer", team: "Design", location: "Ankara", type: "full-time", remote: "remote", posted: "2026-10-01" },
  { id: "3", title: "Design intern", team: "Design", type: "internship", remote: "onsite", posted: "2026-11-30" },
];

test("JobBoard: cards, new marks, counts; filters and search through the binds", async () => {
  const filters = signal({}), query = signal("");
  const applied = [];
  const m = mount(() => h(JobBoard, { jobs: JOBS, now: NOW, get filters() { return filters(); }, setFilters: (v) => filters.set(v), get query() { return query(); }, setQuery: (v) => query.set(v), onApply: (j) => applied.push(j.id) }));
  await tick();
  const titles = () => [...m.el.querySelectorAll(".m-jobs-title")].map((x) => x.textContent);
  assert.deepEqual(titles(), ["Frontend engineer", "Product designer", "Design intern"]);
  assert.equal(m.el.querySelector(".m-jobs-count").textContent, "3 open positions");
  assert.match(m.el.querySelectorAll(".m-jobs-card")[0].textContent, /New/);
  assert.doesNotMatch(m.el.querySelectorAll(".m-jobs-card")[1].textContent, /New/);
  filters.set({ team: ["Design"] });
  await tick();
  assert.deepEqual(titles(), ["Product designer", "Design intern"]);
  query.set("intern");
  await tick();
  assert.deepEqual(titles(), ["Design intern"]);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Apply").click();
  assert.deepEqual(applied, ["3"]);
  m.dispose();
});

test("JobBoard: nothing found offers to clear the filters", async () => {
  const query = signal("astronaut");
  const m = mount(() => h(JobBoard, { jobs: JOBS, get query() { return query(); }, setQuery: (v) => query.set(v) }));
  await tick();
  assert.match(m.el.querySelector(".m-jobs-empty").textContent, /No positions match/);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Clear filters").click();
  await tick();
  assert.equal(query(), "");
  assert.equal(m.el.querySelectorAll(".m-jobs-card").length, 3);
  m.dispose();
});
