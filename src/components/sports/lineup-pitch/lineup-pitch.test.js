import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { LineupPitch, formationSpots } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const XI = Array.from({ length: 11 }, (_, i) => ({ number: i + 1, name: `P${i + 1}`, captain: i === 9 }));

test("formationSpots: the goalkeeper and every line", () => {
  const s = formationSpots("4-4-2");
  assert.equal(s.length, 11);
  assert.deepEqual(s[0], { x: 50, y: 91, line: 0 });
  assert.deepEqual(s.slice(1, 5).map((p) => p.line), [1, 1, 1, 1]);
  assert.equal(s[10].line, 3);
  assert.ok(s[10].y < s[1].y, "attack is at the top");
});

test("LineupPitch: players named with their role; a new formation moves them", async () => {
  const f = signal("4-3-3");
  const m = mount(() => h(LineupPitch, { players: XI, get formation() { return f(); }, setFormation: (v) => f.set(v) }));
  await tick();
  const btns = () => [...m.el.querySelectorAll(".m-lineup-player")];
  assert.equal(btns().length, 11);
  assert.equal(btns()[0].getAttribute("aria-label"), "1 P1, Goalkeeper");
  assert.equal(btns()[9].getAttribute("aria-label"), "10 P10, Forward, Captain");
  const before = btns()[7].style.getPropertyValue("--m-lineup-x");
  f.set("4-4-2");
  await tick();
  assert.notEqual(btns()[7].style.getPropertyValue("--m-lineup-x"), before, "the eighth player moved to the midfield line");
  assert.equal(btns()[7].getAttribute("aria-label"), "8 P8, Midfielder");
  m.dispose();
});

test("LineupPitch: editable swaps two pressed players through bind:players", async () => {
  const players = signal(XI), sel = signal(null);
  const m = mount(() => h(LineupPitch, { editable: true, get players() { return players(); }, setPlayers: (v) => players.set(v), get selected() { return sel(); }, setSelected: (v) => sel.set(v) }));
  await tick();
  const btn = (n) => [...m.el.querySelectorAll(".m-lineup-player")].find((b) => b.getAttribute("aria-label").startsWith(`${n} `));
  btn(2).click();
  await tick();
  assert.ok(btn(2).classList.contains("is-swapping"));
  btn(9).click();
  await tick();
  assert.deepEqual(players().map((p) => p.number).slice(0, 10), [1, 9, 3, 4, 5, 6, 7, 8, 2, 10]);
  assert.equal(sel(), 9);
  m.dispose();
});
