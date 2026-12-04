import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
// the expected texts are English: pin the language (a machine in another language would translate them)
(await import("../../../core/i18n.ts")).locale.set("en");
const { h, render, signal } = await import("../../../index.ts");
const { manualClock, step } = await import("../../../motion/engine/clock.ts");
const { mediaPlayer } = await import("../../../av/index.ts");
const { TheaterPlayer } = await import("./index.ts");
manualClock(true);
const run = (ms) => { for (let i = 0; i < ms / 100; i++) step(100); };
const mounted = [], players = [];
afterEach(() => { for (const d of mounted.splice(0)) try { d(); } catch {} for (const p of players.splice(0)) try { p.dispose(); } catch {} document.body.textContent = ""; });
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); mounted.push(dispose); return { el, dispose }; };
// the test DOM has no media element API: a virtual player (march/av without an element) whose attach is a no-op
const virtual = () => { const p = mediaPlayer(null, { manager: false }); p.attach = () => {}; const load = p.load; p.load = (it) => load({ ...it, duration: 300 }); players.push(p); return p; };
const key = (el, k) => el.dispatchEvent(new globalThis.KeyboardEvent("keydown", { key: k, bubbles: true }));
const items = [
  { id: "a", title: "Making bread", src: "demo:a", channel: "Kitchen", duration: 300,
    chapters: [{ start: 0, end: 60, title: "Flour" }, { start: 60, end: 180, title: "Knead" }, { start: 180, end: 300, title: "Bake" }],
    comments: [{ time: 70, text: "Nice kneading", name: "Ada" }] },
  { id: "b", title: "Sourdough starter", src: "demo:b", channel: "Kitchen", duration: 420 },
  { id: "c", title: "Pizza night", src: "demo:c", channel: "Kitchen", duration: 600 },
];

test("TheaterPlayer: player, chapters (the one playing marked, a press seeks), queue and comments", () => {
  const p = virtual();
  const m = mount(() => h(TheaterPlayer, { items, player: { player: p } }));
  const root = m.el.querySelector(".m-th");
  assert.ok(root.querySelector(".m-th-main .m-vp video"));
  const ch = root.querySelectorAll(".m-th-chapter");
  assert.equal(ch.length, 3);
  assert.match(ch[1].textContent, /1:00.*Knead/);
  p.seek(100);
  assert.ok(ch[1].classList.contains("is-active"), "the chapter under the time");
  ch[2].click();
  assert.equal(Math.round(p.time()), 180);
  assert.equal(root.querySelectorAll(".m-th-next").length, 2, "the queue after the one playing");
  assert.match(root.querySelector(".m-th-next").textContent, /Sourdough starter/);
  assert.ok(root.querySelector(".m-th-comments .m-tc"), "TimedComments under the player");
  assert.ok(root.querySelector(".m-th-theater-btn"));
});

test("TheaterPlayer: theater by button and T (bind), a queue pick starts it, Up next at the end", () => {
  const p = virtual(), wide = signal(false), changed = [];
  const m = mount(() => h(TheaterPlayer, { items, player: { player: p }, "bind:theater": wide, upNextSeconds: 2, onItemChange: (it) => changed.push(it.id), motion: false }));
  const root = m.el.querySelector(".m-th");
  root.querySelector(".m-th-theater-btn").click();
  assert.equal(wide(), true);
  assert.ok(root.classList.contains("is-theater"));
  key(root, "t");
  assert.equal(wide(), false);
  root.querySelectorAll(".m-th-next")[1].click();
  assert.deepEqual(changed, ["a", "c"]);
  assert.equal(root.querySelectorAll(".m-th-next").length, 0);
  const m2 = mount(() => h(TheaterPlayer, { items, player: { player: virtual() }, upNextSeconds: 1, onItemChange: (it) => changed.push(it.id), motion: false }));
  const r2 = m2.el.querySelector(".m-th");
  const p2 = players.at(-1);
  p2.seek(300); p2.play(); run(300);
  assert.ok(r2.querySelector(".m-upnext-card"), "the next video counts down at the end");
  run(1200);
  assert.equal(changed.at(-1), "b");
});

test("TheaterPlayer: parts off, autoplay off, own labels", () => {
  const auto = [];
  const m = mount(() => h(TheaterPlayer, { items, player: { player: virtual() }, class: "mine", onAutoplayChange: (v) => auto.push(v),
    labels: { queue: "Next", autoplay: "Auto" }, parts: { chapters: false, comments: false, theater: false } }));
  const root = m.el.querySelector(".m-th");
  assert.ok(root.classList.contains("mine"));
  for (const sel of [".m-th-chapters", ".m-th-comments", ".m-th-theater-btn"]) assert.equal(root.querySelector(sel), null, sel);
  assert.match(root.querySelector(".m-th-queue").textContent, /Next.*Auto/);
  root.querySelector(".m-th-autoplay [role=switch]").click();
  assert.deepEqual(auto, [false]);
});
