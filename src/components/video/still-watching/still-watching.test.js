import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { StillWatching } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const tick = () => new Promise((r) => setTimeout(r, 5));
// a stand-in player: only what StillWatching drives
const fakePlayer = () => { const playing = signal(true); return { playing, pause: () => playing.set(false) }; };

test("StillWatching: opening pauses the player, asks with the title and focuses Continue", async () => {
  const p = fakePlayer(), open = signal(false);
  const m = mount(() => h(StillWatching, { player: p, open, title: "The Lighthouse", image: "/still.jpg", motion: false }));
  assert.equal(m.el.querySelector("[role=alertdialog]"), null);
  assert.equal(p.playing(), true);
  open.set(true);
  assert.equal(p.playing(), false, "paused");
  const dlg = m.el.querySelector("[role=alertdialog]");
  const q = m.el.querySelector(".m-still-q");
  assert.equal(q.textContent, "Are you still watching The Lighthouse?");
  assert.equal(dlg.getAttribute("aria-labelledby"), q.id);
  assert.ok(m.el.querySelector(".m-still-img"));
  await tick();
  assert.equal(document.activeElement, m.el.querySelector(".m-still-continue"));
  m.dispose();
});

test("StillWatching: Continue, Esc and Exit call back", () => {
  const got = [];
  const m = mount(() => h(StillWatching, { open: true, title: "X", motion: false, onContinue: () => got.push("c"), onExit: () => got.push("x") }));
  m.el.querySelector(".m-still-continue").click();
  m.el.querySelector(".m-still-veil").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  m.el.querySelector(".m-still-exit").click();
  assert.deepEqual(got, ["c", "c", "x"]);
  m.dispose();
});

test("StillWatching: own texts, no image, class", () => {
  const m = mount(() => h(StillWatching, { open: true, title: "Dune", class: "mine", motion: false,
    labels: { question: (t) => `Still with ${t}?`, continue: "Yes", exit: "Leave" } }));
  assert.ok(m.el.querySelector(".m-still").classList.contains("mine"));
  assert.equal(m.el.querySelector(".m-still-q").textContent, "Still with Dune?");
  assert.equal(m.el.querySelector(".m-still-continue").textContent.trim(), "Yes");
  assert.equal(m.el.querySelector(".m-still-exit").textContent.trim(), "Leave");
  assert.equal(m.el.querySelector(".m-still-img"), null);
  m.dispose();
});
