import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { CharCounter, countText } = await import("./index.ts");
const { locale } = await import("../../../core/i18n.ts");
const { setReducedMotion } = await import("../../../motion/env.ts");
locale.set("en");
setReducedMotion(true);
const tick = () => new Promise((r) => setTimeout(r, 0));
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

test("countText: graphemes count an emoji and a combined Turkish letter once; words; UTF-8 bytes; own measure", () => {
  assert.equal(countText("👍🏽👨‍👩‍👧"), 2);
  assert.equal(countText("ğüzel"), 5, "g + combining breve is one letter");
  assert.equal(countText("çalış"), 5);
  assert.equal(countText("Merhaba dünya, nasılsın?", "words"), 3);
  assert.equal(countText("ğ", "bytes"), 2);
  assert.equal(countText("a-b-c", (s) => s.split("-").length), 3);
  assert.equal(countText(""), 0);
});

test("CharCounter: '120 / 280', warning near the limit, '-12' over it; announced only when a threshold is crossed", async () => {
  const v = signal("abc"), levels = [];
  const m = mount(() => h(CharCounter, { value: v, max: 10, onLevelChange: (l, n) => levels.push([l, n]) }));
  const c = m.el.querySelector(".m-chc");
  const num = () => m.el.querySelector(".m-chc-num").textContent;
  const said = () => m.el.querySelector(".m-live-status").textContent;
  assert.equal(num(), "3 / 10");
  assert.ok(c.classList.contains("is-ok"));
  assert.equal(m.el.querySelector(".m-sr-only").textContent, "Characters: 3 of 10");
  v.set("abcdefghi");
  await tick();
  assert.ok(c.classList.contains("is-warn"));
  assert.equal(said(), "Characters left: 1");
  v.set("abcdefghij");
  await tick();
  assert.equal(said(), "Characters left: 1", "no new announcement inside the same level");
  v.set("abcdefghijkl");
  await tick();
  assert.equal(num(), "-2");
  assert.ok(c.classList.contains("is-over"));
  assert.equal(said(), "Characters over the limit: 2");
  v.set("ab");
  await tick();
  assert.deepEqual(levels, [["warn", 9], ["over", 12], ["ok", 2]]);
  m.dispose();
});

test("CharCounter: ring variant fills a ProgressRing and shows what is left near the limit; words; labels", async () => {
  const v = signal("one two");
  const m = mount(() => [
    h(CharCounter, { value: v, max: 4, count: "words", variant: "ring", warnAt: 0.5 }),
    h(CharCounter, { value: v, max: 100, labels: { count: (n, mx) => `${n}/${mx} harf`, total: (n) => `${n} harf` } }),
  ]);
  const [ring, own] = m.el.querySelectorAll(".m-chc");
  assert.ok(ring.querySelector("svg.m-ring"), "a ProgressRing");
  assert.equal(ring.querySelector(".m-chc-num").textContent, "2", "two words left");
  assert.ok(ring.classList.contains("is-warn"));
  assert.equal(ring.querySelector("svg").getAttribute("data-m-color"), "warning");
  assert.equal(own.querySelector(".m-chc-num").textContent, "7/100 harf");
  assert.equal(own.querySelector(".m-sr-only").textContent, "7 harf");
  v.set("one two three four five");
  await tick();
  assert.equal(ring.querySelector(".m-chc-num").textContent, "-1");
  assert.equal(ring.querySelector("svg").getAttribute("data-m-color"), "danger");
  m.dispose();
});

test("CharCounter: wraps a field, follows its typing and describes it; motion off / own motion", async () => {
  const played = [];
  const m = mount(() => h(CharCounter, { max: 5, announce: false, motion: (el, lv) => { played.push(lv); } }, h("textarea", { class: "own" })));
  const area = m.el.querySelector("textarea");
  const c = m.el.querySelector(".m-chc");
  assert.equal(area.getAttribute("aria-describedby"), c.id);
  assert.equal(m.el.querySelector(".m-live-status"), null, "announce off: no live region");
  setReducedMotion(false);
  area.value = "abcdef";
  area.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
  await tick();
  setReducedMotion(true);
  assert.equal(c.querySelector(".m-chc-num").textContent, "-1");
  assert.deepEqual(played, ["over"]);
  m.dispose();
});
