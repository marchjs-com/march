import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { LeagueTable, standings } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const ROWS = [
  { team: "Kartallar", played: 10, won: 6, drawn: 2, lost: 2, goalsFor: 18, goalsAgainst: 9, form: ["W", "W", "D", "L", "W"] },
  { team: "Aslanlar", played: 10, won: 6, drawn: 2, lost: 2, goalsFor: 20, goalsAgainst: 10, form: ["W", "D", "W", "W", "L"] },
  { team: "Fırtına", played: 10, won: 2, drawn: 1, lost: 7, goalsFor: 8, goalsAgainst: 21 },
];

test("standings: points, difference, order, moves", () => {
  const s = standings(ROWS, [3, 1, 0], undefined, { Kartallar: 1, Aslanlar: 2, "Fırtına": 3 });
  assert.deepEqual(s.map((x) => [x.teamInfo.name, x.points, x.diff, x.move]), [["Aslanlar", 20, 10, 1], ["Kartallar", 20, 9, -1], ["Fırtına", 7, -13, 0]]);
});

test("LeagueTable: sorted rows, zones, form marks, highlight", async () => {
  const rows = signal(ROWS);
  const m = mount(() => h(LeagueTable, { get rows() { return rows(); }, highlight: "Kartallar", zones: [{ from: 1, to: 1, label: "Champion", color: "brand-gold" }, { from: 3, to: 3, label: "Relegation", color: "danger" }] }));
  await tick();
  const names = () => [...m.el.querySelectorAll(".m-league-name")].map((n) => n.textContent);
  assert.deepEqual(names(), ["Aslanlar", "Kartallar", "Fırtına"]);
  const trs = [...m.el.querySelectorAll("tbody tr")];
  assert.equal(trs[1].getAttribute("aria-current"), "true");
  assert.ok(trs[0].classList.contains("is-zone"));
  assert.equal(trs[0].querySelectorAll(".m-league-mark").length, 5);
  assert.match(trs[0].querySelector(".m-league-form").textContent, /Win/);
  assert.match(m.el.querySelector(".m-league-legend").textContent, /Champion.*Relegation/);
  rows.set([{ ...ROWS[0], won: 7, played: 11, goalsFor: 20 }, ROWS[1], ROWS[2]]);
  await tick();
  assert.deepEqual(names(), ["Kartallar", "Aslanlar", "Fırtına"], "the rows move");
  m.dispose();
});
