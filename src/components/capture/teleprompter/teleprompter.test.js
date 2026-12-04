import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { Teleprompter, parseScript } = await import("./index.ts");

locale.set("en");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
const key = (el, k) => el.dispatchEvent(Object.assign(new globalThis.Event("keydown", { bubbles: true, cancelable: true }), { key: k }));

test("parseScript: paragraphs by blank lines, [notes] on their own", () => {
  const b = parseScript("Hello and welcome.\nToday: three things.\n\n[Switch to the screen]\nFirst, the map.\n\n\nThanks!");
  assert.deepEqual(b, [
    { kind: "text", text: "Hello and welcome. Today: three things." },
    { kind: "note", text: "Switch to the screen" },
    { kind: "text", text: "First, the map." },
    { kind: "text", text: "Thanks!" },
  ]);
});

test("Teleprompter: region, paragraphs and notes, play / pause by button and Space, speed keys", () => {
  let playing = null, speed = null;
  const m = mount(() => h(Teleprompter, { text: "One.\n\n[Smile]\n\nTwo.", onPlayingChange: (p) => { playing = p; }, onSpeedChange: (s) => { speed = s; } }));
  const root = m.el.querySelector(".m-tp");
  assert.equal(root.getAttribute("aria-label"), "Teleprompter");
  assert.equal(root.querySelectorAll(".m-tp-para").length, 2);
  assert.equal(root.querySelector(".m-tp-note-pill").textContent, "Smile");
  const play = root.querySelector(".m-tp-play");
  play.click();
  assert.equal(playing, true);
  assert.ok(root.classList.contains("is-playing"));
  assert.equal(play.getAttribute("aria-pressed"), "true");
  key(root, " ");
  assert.equal(playing, false);
  key(root, "ArrowUp");
  assert.equal(speed, 1.1);
  key(root, "ArrowDown"); key(root, "ArrowDown");
  assert.equal(speed, 0.9);
  m.dispose();
});

test("Teleprompter: controlled playing, mirror, parts off and own texts", () => {
  const on = signal(true);
  const m = mount(() => h(Teleprompter, { text: "Hi", playing: on, onPlayingChange: (p) => on.set(p), mirror: true, controls: false, marker: false, labels: { region: "Prompter" }, class: "mine" }));
  const root = m.el.querySelector(".m-tp");
  assert.ok(root.classList.contains("mine") && root.classList.contains("is-mirrored") && root.classList.contains("is-playing"));
  assert.equal(root.getAttribute("aria-label"), "Prompter");
  assert.equal(!!root.querySelector(".m-tp-bar"), false);
  assert.equal(!!root.querySelector(".m-tp-marker"), false);
  on.set(false);
  assert.ok(!root.classList.contains("is-playing"));
  m.dispose();
});
