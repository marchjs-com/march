import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { ApplicationBoard } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const NOW = Date.UTC(2026, 11, 5);
const PEOPLE = [
  { id: "a", name: "Ayşe Yılmaz", position: "Designer", stage: "applied", rating: 4, since: "2026-12-01" },
  { id: "b", name: "Mert Kaya", position: "Engineer", stage: "interview", since: "2026-11-01", tags: ["Remote"] },
  { id: "c", name: "Ece Demir", position: "Engineer", stage: "applied" },
];

test("ApplicationBoard: stages as columns with the candidates, days in stage and ratings", async () => {
  const m = mount(() => h(ApplicationBoard, { candidates: PEOPLE, now: NOW }));
  await tick();
  const cols = [...m.el.querySelectorAll(".m-kanban-col, [class*=m-kanban-col]")];
  assert.ok(cols.length >= 6, "six stages");
  assert.match(m.el.textContent, /Applied.*Screening.*Interview.*Offer.*Hired.*Not moving on/s);
  const ayse = [...m.el.querySelectorAll(".m-apply-card")].find((c) => c.textContent.includes("Ayşe"));
  assert.match(ayse.textContent, /4 d/);
  const rating = ayse.querySelector(".m-rating");
  assert.ok(rating && rating.classList.contains("is-readonly"), "a read-only rating");
  assert.equal(rating.getAttribute("aria-label"), "Rated 4 of 5");
  const mert = [...m.el.querySelectorAll(".m-apply-card")].find((c) => c.textContent.includes("Mert"));
  assert.ok(mert.querySelector(".m-apply-days.is-stale"));
  m.dispose();
});

test("ApplicationBoard: search and position narrow the cards; a move writes bind:candidates", async () => {
  const people = signal(PEOPLE), position = signal(""), moves = [];
  const m = mount(() => h(ApplicationBoard, { now: NOW, get candidates() { return people(); }, setCandidates: (v) => people.set(v), get position() { return position(); }, setPosition: (v) => position.set(v), onMove: (c, f, t) => moves.push([c.id, f, t]) }));
  await tick();
  assert.equal(m.el.querySelectorAll(".m-apply-card").length, 3);
  position.set("Engineer");
  await tick();
  assert.equal(m.el.querySelectorAll(".m-apply-card").length, 2);
  const card = [...m.el.querySelectorAll("[tabindex]")].find((x) => x.textContent.includes("Ece Demir") && x.querySelector?.(".m-apply-card"));
  card.focus();
  card.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true, cancelable: true }));
  await tick();
  assert.deepEqual(moves, [["c", "applied", "screening"]]);
  assert.equal(people().find((p) => p.id === "c").stage, "screening");
  m.dispose();
});
