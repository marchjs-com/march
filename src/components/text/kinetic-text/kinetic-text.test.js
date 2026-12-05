import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { KineticText } = await import("./index.ts");
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("KineticText: the real text is there; at mount the effect splits it with an accessible copy", async () => {
  const m = mount(() => h(KineticText, { text: "Merhaba dünya", trigger: "mount", effect: "words" }));
  const root = m.el.querySelector(".m-ktext");
  assert.equal(root.tagName, "SPAN");
  await tick();
  assert.ok(root.querySelector(".m-tx-sr"), "a hidden copy is read");
  assert.equal(root.querySelector(".m-tx-sr").textContent, "Merhaba dünya");
  assert.equal(root.querySelector(".m-tx").getAttribute("aria-hidden"), "true");
  m.dispose();
});

test("KineticText: motion off shows plain text; a new text replaces it; `as` picks the element", async () => {
  const text = signal("Bir");
  const m = mount(() => h(KineticText, { text, as: "h2", trigger: "mount", motion: false, class: "big" }));
  await tick();
  const root = m.el.querySelector("h2.m-ktext.big");
  assert.equal(root.textContent, "Bir");
  assert.ok(!root.querySelector(".m-tx"));
  text.set("İki");
  await tick();
  assert.equal(root.textContent, "İki");
  m.dispose();
});

test("KineticText: manual plays on each `play` change with an own animation; onDone runs", async () => {
  const step = signal(0), calls = [];
  let done = 0;
  const own = (el, o) => { calls.push(o); return { playback: null, split: null, finished: Promise.resolve(), replay() { return this; }, stop() {} }; };
  const m = mount(() => h(KineticText, { text: "Hi", trigger: "manual", effect: own, play: step, duration: 300, stagger: 10, onDone: () => done++ }));
  await tick();
  assert.equal(calls.length, 0, "manual: nothing before play changes");
  step.set(1);
  await tick();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].duration, 300);
  assert.equal(calls[0].stagger, 10);
  assert.equal(calls[0].out, false);
  assert.equal(done, 1);
  m.dispose();
});

test("KineticText: hover starts it", async () => {
  const calls = [];
  const own = () => { calls.push(1); return { playback: null, split: null, finished: new Promise(() => {}), replay() { return this; }, stop() {} }; };
  const m = mount(() => h(KineticText, { text: "Hi", trigger: "hover", effect: own }));
  await tick();
  m.el.querySelector(".m-ktext").dispatchEvent(new globalThis.Event("pointerenter"));
  assert.equal(calls.length, 1);
  m.dispose();
});
