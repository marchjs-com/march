import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { Scoreboard } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("Scoreboard: score, clock with added time, live badge, scorers and stats", async () => {
  const score = signal([1, 1]);
  const m = mount(() => h(Scoreboard, { home: "Aslanlar", away: { id: "k", name: "Kartallar", short: "KRT", color: "brand-blue" }, get score() { return score(); }, minute: 90, added: 3, period: "2nd half",
    scorers: [{ side: "home", player: "Demir", minute: 12 }, { side: "away", player: "Kaya", minute: 40, note: "pen." }], stats: [{ label: "Possession", home: 58, away: 42, unit: "%" }] }));
  await tick();
  const board = m.el.querySelector("[role=status]");
  assert.equal(board.getAttribute("aria-label"), "Aslanlar 1, Kartallar 1");
  assert.equal(m.el.querySelector(".m-sb-time").textContent, "90' +3");
  assert.match(m.el.querySelector(".m-sb-clock").textContent, /Live/);
  assert.match(m.el.querySelector(".m-sb-scorers.is-away").textContent, /Kaya 40' \(pen\.\)/);
  assert.equal(m.el.querySelectorAll(".m-sb-stat").length, 1);
  score.set([2, 1]);
  await tick();
  assert.equal(board.getAttribute("aria-label"), "Aslanlar 2, Kartallar 1");
  m.dispose();
});

test("Scoreboard: states other than live say themselves; upcoming shows the kick-off", async () => {
  const status = signal("upcoming");
  const m = mount(() => h(Scoreboard, { home: "A", away: "B", kickoff: "20:45", get status() { return status(); } }));
  await tick();
  assert.equal(m.el.querySelector(".m-sb-time").textContent, "20:45");
  assert.match(m.el.querySelector(".m-sb-dash").textContent, /vs/);
  status.set("finished");
  await tick();
  assert.equal(m.el.querySelector(".m-sb-time").textContent, "FT");
  assert.match(m.el.querySelector(".m-sb-clock").textContent, /Full-time/);
  m.dispose();
});
