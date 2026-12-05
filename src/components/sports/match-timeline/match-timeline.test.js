import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { MatchTimeline, runningScore } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const EVENTS = [
  { minute: 12, type: "goal", side: "home", player: "Demir", detail: "Şahin" },
  { minute: 33, type: "yellow", side: "away", player: "Kaya" },
  { minute: 45, added: 2, type: "note", detail: "Half-time" },
  { minute: 58, type: "own-goal", side: "home", player: "Öz" },
  { minute: 61, type: "sub", side: "away", player: "Yıldız", detail: "Kaya" },
];

test("runningScore: own goals count for the other side", () => {
  const s = runningScore(EVENTS);
  assert.deepEqual([...s.values()], [[1, 0], [1, 1]]);
});

test("MatchTimeline: sides, words, the running score; filter and order through the binds", async () => {
  const filter = signal("all"), order = signal("asc");
  const m = mount(() => h(MatchTimeline, { events: EVENTS, home: "Aslanlar", away: "Kartallar", get filter() { return filter(); }, setFilter: (v) => filter.set(v), get order() { return order(); }, setOrder: (v) => order.set(v) }));
  await tick();
  const rows = () => [...m.el.querySelectorAll(".m-mtl-row")];
  assert.equal(rows().length, 5);
  assert.ok(rows()[0].classList.contains("is-home"));
  assert.match(rows()[0].textContent, /Demir.*Goal · 1–0 · assist: Şahin.*12'/s);
  assert.match(rows()[2].textContent, /45'\+2.*Half-time/);
  assert.match(rows()[4].textContent, /Yıldız.*off: Kaya/);
  assert.equal(m.el.querySelectorAll(".m-mtl-tick").length, 3, "two goals and a card on the strip");
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Cards").click();
  await tick();
  assert.equal(filter(), "cards");
  assert.equal(rows().length, 1);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "All").click();
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Newest").click();
  await tick();
  assert.match(rows()[0].textContent, /61'/);
  m.dispose();
});
