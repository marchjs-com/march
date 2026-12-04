import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { SkipButton } = await import("./index.ts");
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };
// a stand-in player: only what SkipButton reads and drives
const fakePlayer = (t0 = 0) => { const time = signal(t0); return { time, seek: (s) => time.set(s) }; };
const ranges = [{ start: 5, end: 60, kind: "intro" }, { start: 100, end: 130, kind: "recap" }, { start: 500, end: 560, kind: "credits" }];

test("SkipButton: shows inside a range with the kind's text, pressing seeks to its end", () => {
  const p = fakePlayer(2), skipped = [];
  const m = mount(() => h(SkipButton, { player: p, ranges, onSkip: (r) => skipped.push(r.kind) }));
  assert.equal(m.el.querySelector("button"), null, "nothing before the intro");
  p.time.set(10);
  const b = m.el.querySelector("button");
  assert.ok(b);
  assert.equal(b.textContent.trim(), "Skip intro");
  b.click();
  assert.equal(p.time(), 60);
  assert.deepEqual(skipped, ["intro"]);
  assert.equal(m.el.querySelector("button"), null, "gone after the range");
  p.time.set(110);
  assert.equal(m.el.querySelector("button").textContent.trim(), "Skip recap");
  m.dispose();
});

test("SkipButton: hidden kinds, own texts, no fill, placement, time without a player", () => {
  const time = signal(510), got = [];
  const m = mount(() => h(SkipButton, { time, ranges, hide: ["recap"], fill: false, placement: "top-start", class: "mine", motion: false,
    labels: { credits: "Jump the credits" }, onSkip: (r) => got.push(r.end) }));
  const root = m.el.querySelector(".m-skip");
  assert.ok(root.classList.contains("m-skip-top-start") && root.classList.contains("mine"));
  assert.equal(m.el.querySelector(".m-skip-fill"), null);
  const b = m.el.querySelector("button");
  assert.equal(b.textContent.trim(), "Jump the credits");
  b.click();
  assert.deepEqual(got, [560]);
  time.set(110);
  assert.equal(m.el.querySelector("button"), null, "recap is hidden");
  m.dispose();
});

test("SkipButton: a range's own label wins; the fill follows the time left", () => {
  const p = fakePlayer(10);
  const m = mount(() => h(SkipButton, { player: p, ranges: [{ start: 0, end: 20, label: "Skip the cold open" }] }));
  assert.equal(m.el.querySelector("button").textContent.trim(), "Skip the cold open");
  assert.match(m.el.querySelector(".m-skip-fill").style.getPropertyValue("transform"), /scaleX\(0\.5\)/);
  m.dispose();
});
