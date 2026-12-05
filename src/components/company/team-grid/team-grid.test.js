import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { TeamGrid } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const PEOPLE = [
  { id: "a", name: "Ayşe Yılmaz", role: "Designer", team: "Design", city: "İstanbul", bio: "Draws the interfaces.", email: "ayse@example.com" },
  { id: "b", name: "Mert Kaya", role: "Engineer", team: "Product", skills: ["March"] },
  { id: "c", name: "Ece Demir", role: "Researcher", team: "Design" },
];

test("TeamGrid: team chips filter through bind:team; the count is announced", async () => {
  const team = signal("");
  const m = mount(() => h(TeamGrid, { members: PEOPLE, get team() { return team(); }, setTeam: (v) => team.set(v) }));
  await tick();
  const names = () => [...m.el.querySelectorAll(".m-team-name")].map((n) => n.textContent);
  assert.deepEqual(names(), ["Ayşe Yılmaz", "Mert Kaya", "Ece Demir"]);
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Design · 2").click();
  await tick();
  assert.equal(team(), "Design");
  assert.deepEqual(names(), ["Ayşe Yılmaz", "Ece Demir"]);
  assert.equal(m.el.querySelector("[role=status]").textContent, "2 people");
  m.dispose();
});

test("TeamGrid: a card opens with the bio and e-mail, Escape closes it", async () => {
  const open = signal(null);
  const m = mount(() => h(TeamGrid, { members: PEOPLE, get open() { return open(); }, setOpen: (v) => open.set(v) }));
  await tick();
  const face = m.el.querySelector(".m-team-face");
  assert.equal(face.getAttribute("aria-label"), "Ayşe Yılmaz, Designer");
  face.click();
  await tick();
  assert.equal(open(), "a");
  assert.equal(face.getAttribute("aria-expanded"), "true");
  assert.match(m.el.querySelector(".m-team-more").textContent, /Draws the interfaces\..*E-mail/);
  face.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  await tick();
  assert.equal(open(), null);
  assert.equal(m.el.querySelector(".m-team-more"), null);
  m.dispose();
});
