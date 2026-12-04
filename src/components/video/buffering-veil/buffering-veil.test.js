import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { BufferingVeil } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// a stand-in player: only what BufferingVeil reads
const fakePlayer = () => ({ waiting: signal(false) });

test("BufferingVeil: shows only after the player has waited longer than the delay", async () => {
  const p = fakePlayer();
  const m = mount(() => h(BufferingVeil, { player: p, delay: 30 }));
  p.waiting.set(true);
  assert.equal(m.el.querySelector("[role=status]"), null, "not at once");
  p.waiting.set(false);
  await wait(50);
  assert.equal(m.el.querySelector("[role=status]"), null, "a short stall never shows");
  p.waiting.set(true);
  await wait(50);
  const s = m.el.querySelector("[role=status]");
  assert.ok(s);
  assert.equal(s.getAttribute("aria-label"), "Loading");
  assert.equal(s.querySelector(".m-sr-only").textContent, "Loading");
  assert.ok(s.classList.contains("m-buf-liquid") && s.classList.contains("m-buf-dim"));
  assert.equal(m.el.querySelectorAll(".m-buf-blob").length, 5, "four orbiting blobs and the core");
  assert.match(m.el.querySelector("g[filter]").getAttribute("filter"), /^url\(#m-buf-goo/);
  p.waiting.set(false);
  assert.equal(m.el.querySelector("[role=status]"), null, "gone at once");
  m.dispose();
});

test("BufferingVeil: active without a player, ring and pulse, no dim, own label, still", () => {
  const variant = signal("ring");
  const m = mount(() => h(BufferingVeil, { active: true, delay: 0, variant, dim: false, label: "Buffering", motion: false, class: "mine" }));
  assert.ok(m.el.querySelector(".m-buf").classList.contains("mine"));
  const s = m.el.querySelector("[role=status]");
  assert.equal(s.getAttribute("aria-label"), "Buffering");
  assert.ok(!s.classList.contains("m-buf-dim"));
  assert.ok(m.el.querySelector(".m-loading.m-buf-ring-spin.m-buf-still"), "the Spinner, stopped");
  variant.set("pulse");
  assert.equal(m.el.querySelectorAll(".m-buf-wave").length, 2);
  assert.ok(m.el.querySelector(".m-buf-core"));
  m.dispose();
});
