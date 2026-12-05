import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TournamentBracket, bracketFrom, matchWinner } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("bracketFrom: seeding, rounds and byes", () => {
  const r = bracketFrom(["A", "B", "C", "D", "E", "F", "G", "H"]);
  assert.equal(r.length, 3);
  assert.deepEqual(r[0].matches.map((m) => [m.a.team, m.b.team]), [["A", "H"], ["D", "E"], ["B", "G"], ["C", "F"]]);
  const six = bracketFrom(["A", "B", "C", "D", "E", "F"]);
  assert.equal(six[0].matches[0].winner, "a", "A gets a bye");
  assert.equal(six[1].matches[0].a.team, "A", "and goes through");
  assert.equal(matchWinner(six[0].matches[0]).name, "A");
});

test("TournamentBracket: round names, winners, a pressed match, the lit road", async () => {
  const rounds = [
    { matches: [{ id: "s1", a: { team: "Aslanlar", score: 2 }, b: { team: "Kartallar", score: 1 }, winner: "a" }, { id: "s2", a: { team: "Fırtına", score: 0 }, b: { team: "Kanaryalar", score: 3 }, winner: "b" }] },
    { matches: [{ id: "f", a: { team: "Aslanlar" }, b: { team: "Kanaryalar" }, status: "live" }] },
  ];
  const hl = signal(null), pressed = [];
  const m = mount(() => h(TournamentBracket, { rounds, get highlight() { return hl(); }, setHighlight: (v) => hl.set(v), onMatch: (x) => pressed.push(x.id) }));
  await tick();
  assert.deepEqual([...m.el.querySelectorAll(".m-brk-title")].map((x) => x.textContent), ["Semi-finals", "Final"]);
  const first = m.el.querySelector(".m-brk-match");
  assert.equal(first.getAttribute("aria-label"), "Aslanlar against Kartallar");
  assert.ok(first.querySelectorAll(".m-brk-side")[0].classList.contains("is-won"));
  assert.ok(first.querySelectorAll(".m-brk-side")[1].classList.contains("is-lost"));
  assert.match(m.el.querySelector(".m-brk-round.is-final").textContent, /Live/);
  first.click();
  assert.deepEqual(pressed, ["s1"]);
  hl.set("Aslanlar");
  await tick();
  assert.deepEqual([...m.el.querySelectorAll(".m-brk-match")].map((x) => x.classList.contains("is-road")), [true, false, true]);
  m.dispose();
});
